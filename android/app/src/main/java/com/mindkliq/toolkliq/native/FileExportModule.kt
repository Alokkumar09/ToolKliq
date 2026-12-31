package com.mindkliq.toolkliq.native

import android.app.Activity
import android.content.ClipData
import android.content.ContentValues
import android.content.Intent
import android.media.MediaScannerConnection
import android.net.Uri
import android.os.Build
import android.os.Environment
import android.provider.MediaStore
import androidx.core.content.FileProvider
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.BaseActivityEventListener
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import com.facebook.react.bridge.ReadableArray
import java.io.BufferedInputStream
import java.io.BufferedOutputStream
import java.io.File
import java.io.FileInputStream
import java.io.FileOutputStream
import java.util.concurrent.Executors
import java.util.zip.ZipEntry
import java.util.zip.ZipOutputStream

class FileExportModule(
  private val reactContext: ReactApplicationContext,
) : ReactContextBaseJavaModule(reactContext) {

  private val executor = Executors.newSingleThreadExecutor { runnable ->
    Thread(runnable, "ToolKliq-FileExport").apply { priority = Thread.NORM_PRIORITY }
  }

  private var pendingCameraPromise: Promise? = null
  private var pendingCameraFile: File? = null

  private val activityEventListener = object : BaseActivityEventListener() {
    override fun onActivityResult(
      activity: Activity,
      requestCode: Int,
      resultCode: Int,
      data: Intent?,
    ) {
      if (requestCode != REQUEST_CODE_CAMERA) {
        return
      }
      val promise = pendingCameraPromise
      val file = pendingCameraFile
      pendingCameraPromise = null
      pendingCameraFile = null
      if (promise == null) {
        return
      }
      if (resultCode != Activity.RESULT_OK) {
        try { file?.delete() } catch (_: Exception) {}
        promise.reject("CAMERA_CANCELLED", "Camera capture cancelled")
        return
      }
      if (file == null || !file.exists() || file.length() == 0L) {
        try { file?.delete() } catch (_: Exception) {}
        promise.reject("CAMERA_EMPTY", "Captured photo could not be saved")
        return
      }
      promise.resolve(
        Arguments.createMap().apply {
          putString("uri", Uri.fromFile(file).toString())
          putString("path", file.absolutePath)
          putString("name", file.name)
          putString("mimeType", "image/jpeg")
          putDouble("size", file.length().toDouble())
        },
      )
    }
  }

  init {
    reactContext.addActivityEventListener(activityEventListener)
  }

  companion object {
    private const val SUBDIR = "ToolKliq"
    private const val REQUEST_CODE_CAMERA = 41021
  }

  override fun getName(): String = "FileExportModule"

  override fun invalidate() {
    reactContext.removeActivityEventListener(activityEventListener)
    pendingCameraPromise?.reject("CAMERA_CANCELLED", "Module invalidated")
    pendingCameraPromise = null
    pendingCameraFile = null
    executor.shutdownNow()
    super.invalidate()
  }

  @ReactMethod
  fun capturePhoto(promise: Promise) {
    val activity = reactContext.currentActivity
    if (activity == null) {
      promise.reject("NO_ACTIVITY", "Screen is not ready to open the camera")
      return
    }
    if (pendingCameraPromise != null) {
      promise.reject("CAMERA_BUSY", "Camera is already open")
      return
    }
    try {
      val captureIntent = Intent(MediaStore.ACTION_IMAGE_CAPTURE)
      if (captureIntent.resolveActivity(reactContext.packageManager) == null) {
        promise.reject("NO_CAMERA_APP", "No camera app found on this device")
        return
      }
      val camDir = File(reactContext.cacheDir, "toolkliq_camera").apply { mkdirs() }
      val outFile = File(camDir, "ToolKliq_Camera_${System.currentTimeMillis()}.jpg")
      val contentUri = FileProvider.getUriForFile(
        reactContext,
        "${reactContext.packageName}.fileprovider",
        outFile,
      )
      captureIntent.putExtra(MediaStore.EXTRA_OUTPUT, contentUri)
      captureIntent.clipData = ClipData.newRawUri("photo", contentUri)
      captureIntent.addFlags(
        Intent.FLAG_GRANT_READ_URI_PERMISSION or Intent.FLAG_GRANT_WRITE_URI_PERMISSION,
      )
      pendingCameraFile = outFile
      pendingCameraPromise = promise
      activity.startActivityForResult(captureIntent, REQUEST_CODE_CAMERA)
    } catch (e: Exception) {
      try { pendingCameraFile?.delete() } catch (_: Exception) {}
      pendingCameraFile = null
      pendingCameraPromise = null
      promise.reject("CAMERA_ERROR", e.message ?: "Failed to open camera", e)
    }
  }

  @ReactMethod
  fun saveToDownloads(sourcePath: String, fileName: String, mimeType: String, promise: Promise) {
    executor.execute {
      try {
        val srcFile = resolveLocalFile(sourcePath)
        if (!srcFile.exists()) {
          throw IllegalArgumentException("Source file does not exist")
        }

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
          val resolver = reactContext.contentResolver
          val values = ContentValues().apply {
            put(MediaStore.Downloads.DISPLAY_NAME, fileName)
            put(MediaStore.Downloads.MIME_TYPE, mimeType)
            put(MediaStore.Downloads.RELATIVE_PATH, "${Environment.DIRECTORY_DOWNLOADS}/$SUBDIR")
            put(MediaStore.Downloads.IS_PENDING, 1)
          }
          val itemUri = resolver.insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, values)
            ?: throw IllegalStateException("Failed to create MediaStore download entry")

          try {
            resolver.openOutputStream(itemUri)?.use { out ->
              FileInputStream(srcFile).use { input -> input.copyTo(out) }
            } ?: throw IllegalStateException("Unable to open output stream for download")

            values.clear()
            values.put(MediaStore.Downloads.IS_PENDING, 0)
            resolver.update(itemUri, values, null, null)
          } catch (e: Exception) {
            resolver.delete(itemUri, null, null)
            throw e
          }

          promise.resolve(
            Arguments.createMap().apply {
              putString("uri", itemUri.toString())
              putString("fileName", fileName)
              putString("savedPath", "Downloads/$SUBDIR/$fileName")
              putDouble("bytes", srcFile.length().toDouble())
              putString("location", "downloads")
            },
          )
        } else {
          @Suppress("DEPRECATION")
          val publicDownloads = Environment.getExternalStoragePublicDirectory(Environment.DIRECTORY_DOWNLOADS)
          val targetDir = File(publicDownloads, SUBDIR)
          val created = targetDir.exists() || targetDir.mkdirs()
          val finalDir = if (created && targetDir.canWrite()) {
            targetDir
          } else {
            File(reactContext.getExternalFilesDir(Environment.DIRECTORY_DOWNLOADS), SUBDIR).apply { mkdirs() }
          }
          val dstFile = File(finalDir, fileName)
          FileInputStream(srcFile).use { input ->
            FileOutputStream(dstFile).use { output -> input.copyTo(output) }
          }
          MediaScannerConnection.scanFile(reactContext, arrayOf(dstFile.absolutePath), arrayOf(mimeType), null)
          promise.resolve(
            Arguments.createMap().apply {
              putString("uri", Uri.fromFile(dstFile).toString())
              putString("fileName", fileName)
              putString("savedPath", dstFile.absolutePath)
              putDouble("bytes", dstFile.length().toDouble())
              putString("location", "downloads")
            },
          )
        }
      } catch (e: Exception) {
        promise.reject("EXPORT_DOWNLOADS_ERROR", e.message ?: "Failed to save file to Downloads", e)
      }
    }
  }

  @ReactMethod
  fun saveToGallery(sourcePath: String, fileName: String, mimeType: String, promise: Promise) {
    executor.execute {
      try {
        val srcFile = resolveLocalFile(sourcePath)
        if (!srcFile.exists()) {
          throw IllegalArgumentException("Source file does not exist")
        }

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
          val resolver = reactContext.contentResolver
          val values = ContentValues().apply {
            put(MediaStore.Images.Media.DISPLAY_NAME, fileName)
            put(MediaStore.Images.Media.MIME_TYPE, mimeType)
            put(MediaStore.Images.Media.RELATIVE_PATH, "${Environment.DIRECTORY_PICTURES}/$SUBDIR")
            put(MediaStore.Images.Media.IS_PENDING, 1)
          }
          val itemUri = resolver.insert(MediaStore.Images.Media.EXTERNAL_CONTENT_URI, values)
            ?: throw IllegalStateException("Failed to create MediaStore gallery entry")

          try {
            resolver.openOutputStream(itemUri)?.use { out ->
              FileInputStream(srcFile).use { input -> input.copyTo(out) }
            } ?: throw IllegalStateException("Unable to open gallery output stream")

            values.clear()
            values.put(MediaStore.Images.Media.IS_PENDING, 0)
            resolver.update(itemUri, values, null, null)
          } catch (e: Exception) {
            resolver.delete(itemUri, null, null)
            throw e
          }

          promise.resolve(
            Arguments.createMap().apply {
              putString("uri", itemUri.toString())
              putString("fileName", fileName)
              putString("savedPath", "Pictures/$SUBDIR/$fileName")
              putDouble("bytes", srcFile.length().toDouble())
              putString("location", "gallery")
            },
          )
        } else {
          @Suppress("DEPRECATION")
          val picturesDir = Environment.getExternalStoragePublicDirectory(Environment.DIRECTORY_PICTURES)
          val targetDir = File(picturesDir, SUBDIR)
          val created = targetDir.exists() || targetDir.mkdirs()
          val finalDir = if (created && targetDir.canWrite()) {
            targetDir
          } else {
            File(reactContext.getExternalFilesDir(Environment.DIRECTORY_PICTURES), SUBDIR).apply { mkdirs() }
          }
          val dstFile = File(finalDir, fileName)
          FileInputStream(srcFile).use { input ->
            FileOutputStream(dstFile).use { output -> input.copyTo(output) }
          }
          MediaScannerConnection.scanFile(reactContext, arrayOf(dstFile.absolutePath), arrayOf(mimeType), null)
          promise.resolve(
            Arguments.createMap().apply {
              putString("uri", Uri.fromFile(dstFile).toString())
              putString("fileName", fileName)
              putString("savedPath", dstFile.absolutePath)
              putDouble("bytes", dstFile.length().toDouble())
              putString("location", "gallery")
            },
          )
        }
      } catch (e: Exception) {
        promise.reject("EXPORT_GALLERY_ERROR", e.message ?: "Failed to save image to Gallery", e)
      }
    }
  }

  @ReactMethod
  fun shareFile(sourcePath: String, mimeType: String, promise: Promise) {
    try {
      val file = ensureShareableCacheFile(sourcePath)
      val authority = "${reactContext.packageName}.fileprovider"
      val contentUri = FileProvider.getUriForFile(reactContext, authority, file)

      val shareIntent = Intent(Intent.ACTION_SEND).apply {
        type = mimeType
        putExtra(Intent.EXTRA_STREAM, contentUri)
        addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
      }
      val chooser = Intent.createChooser(shareIntent, "Share via ToolKliq").apply {
        addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_GRANT_READ_URI_PERMISSION)
      }
      reactContext.startActivity(chooser)
      promise.resolve(true)
    } catch (e: Exception) {
      promise.reject("SHARE_FILE_ERROR", e.message ?: "Failed to share file", e)
    }
  }

  @ReactMethod
  fun openFile(sourcePathOrUri: String, mimeType: String, promise: Promise) {
    try {
      val targetUri = if (sourcePathOrUri.startsWith("content://")) {
        Uri.parse(sourcePathOrUri)
      } else {
        val file = ensureShareableCacheFile(sourcePathOrUri)
        FileProvider.getUriForFile(reactContext, "${reactContext.packageName}.fileprovider", file)
      }

      val viewIntent = Intent(Intent.ACTION_VIEW).apply {
        setDataAndType(targetUri, mimeType)
        addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_GRANT_READ_URI_PERMISSION)
      }
      val chooser = Intent.createChooser(viewIntent, "Open file").apply {
        addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_GRANT_READ_URI_PERMISSION)
      }
      reactContext.startActivity(chooser)
      promise.resolve(true)
    } catch (e: Exception) {
      promise.reject("OPEN_FILE_ERROR", e.message ?: "No compatible app found to open this file", e)
    }
  }

  @ReactMethod
  fun zipFiles(sourcePaths: ReadableArray, zipFileName: String, promise: Promise) {
    executor.execute {
      try {
        if (sourcePaths.size() == 0) {
          throw IllegalArgumentException("No files provided to zip")
        }
        val safeName = if (zipFileName.trim().lowercase().endsWith(".zip")) {
          zipFileName.trim()
        } else {
          "${zipFileName.trim().ifEmpty { "ToolKliq_Files" }}.zip"
        }
        val workDir = File(reactContext.cacheDir, "toolkliq_work").apply { mkdirs() }
        val outFile = File(workDir, safeName)
        val usedNames = HashSet<String>()
        var addedCount = 0
        val buffer = ByteArray(16384)

        ZipOutputStream(BufferedOutputStream(FileOutputStream(outFile))).use { zos ->
          for (i in 0 until sourcePaths.size()) {
            val path = sourcePaths.getString(i) ?: continue
            val src = resolveLocalFile(path)
            if (!src.exists()) continue

            var entryName = src.name
            var suffix = 1
            while (!usedNames.add(entryName)) {
              val dot = src.name.lastIndexOf('.')
              entryName = if (dot > 0) {
                "${src.name.substring(0, dot)}_$suffix${src.name.substring(dot)}"
              } else {
                "${src.name}_$suffix"
              }
              suffix += 1
            }

            zos.putNextEntry(ZipEntry(entryName))
            BufferedInputStream(FileInputStream(src)).use { bis ->
              while (true) {
                val read = bis.read(buffer)
                if (read <= 0) break
                zos.write(buffer, 0, read)
              }
            }
            zos.closeEntry()
            addedCount += 1
          }
        }

        if (addedCount == 0) {
          outFile.delete()
          throw IllegalStateException("No readable files were found to zip")
        }

        promise.resolve(
          Arguments.createMap().apply {
            putString("outputPath", outFile.absolutePath)
            putString("outputUri", Uri.fromFile(outFile).toString())
            putString("fileName", outFile.name)
            putString("mimeType", "application/zip")
            putDouble("bytes", outFile.length().toDouble())
            putInt("fileCount", addedCount)
          },
        )
      } catch (e: Exception) {
        promise.reject("ZIP_ERROR", e.message ?: "Failed to create ZIP archive", e)
      }
    }
  }

  @ReactMethod
  fun cleanupTempCache(promise: Promise) {
    executor.execute {
      try {
        var freedBytes = 0L
        val dirs = listOf(
          File(reactContext.cacheDir, "toolkliq_work"),
          File(reactContext.cacheDir, "toolkliq_share"),
          File(reactContext.cacheDir, "toolkliq_thumbs"),
          File(reactContext.cacheDir, "toolkliq_camera"),
        )
        for (dir in dirs) {
          if (dir.exists()) {
            dir.listFiles()?.forEach { file ->
              val size = file.length()
              if (file.delete()) {
                freedBytes += size
              }
            }
          }
        }
        promise.resolve(freedBytes.toDouble())
      } catch (e: Exception) {
        promise.reject("CACHE_CLEAN_ERROR", e.message ?: "Failed to clear temp cache", e)
      }
    }
  }

  private fun ensureShareableCacheFile(sourcePath: String): File {
    val srcFile = resolveLocalFile(sourcePath)
    if (!srcFile.exists()) {
      throw IllegalArgumentException("File not found: $sourcePath")
    }
    val cacheRoot = reactContext.cacheDir.canonicalPath
    if (srcFile.canonicalPath.startsWith(cacheRoot)) {
      return srcFile
    }
    val shareDir = File(reactContext.cacheDir, "toolkliq_share").apply { mkdirs() }
    val copy = File(shareDir, srcFile.name)
    FileInputStream(srcFile).use { input ->
      FileOutputStream(copy).use { output -> input.copyTo(output) }
    }
    return copy
  }

  private fun resolveLocalFile(pathOrUri: String): File {
    val stripped = if (pathOrUri.startsWith("file://")) {
      Uri.parse(pathOrUri).path ?: pathOrUri.removePrefix("file://")
    } else {
      pathOrUri
    }
    return File(stripped)
  }
}
