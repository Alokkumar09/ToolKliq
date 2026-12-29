package com.mindkliq.toolkliq.native

import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.ColorMatrix
import android.graphics.ColorMatrixColorFilter
import android.graphics.ImageDecoder
import android.graphics.Matrix
import android.graphics.Paint
import android.graphics.Rect
import android.graphics.Typeface
import android.media.ExifInterface
import android.net.Uri
import android.os.Build
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import com.facebook.react.bridge.ReadableArray
import com.facebook.react.bridge.ReadableMap
import com.facebook.react.modules.core.DeviceEventManagerModule
import java.io.ByteArrayOutputStream
import java.io.File
import java.io.FileInputStream
import java.io.FileOutputStream
import java.io.InputStream
import java.util.concurrent.Executors
import java.util.concurrent.atomic.AtomicBoolean
import kotlin.math.max
import kotlin.math.min
import kotlin.math.roundToInt

class ImageEngineModule(
  private val reactContext: ReactApplicationContext,
) : ReactContextBaseJavaModule(reactContext) {

  private val executor = Executors.newSingleThreadExecutor { runnable ->
    Thread(runnable, "ToolKliq-ImageEngine").apply { priority = Thread.NORM_PRIORITY }
  }

  private val cancelRequested = AtomicBoolean(false)

  @ReactMethod
  fun cancelCurrentJob() {
    cancelRequested.set(true)
  }

  @ReactMethod
  fun addListener(eventName: String) {
    // Required for React Native NativeEventEmitter compatibility.
  }

  @ReactMethod
  fun removeListeners(count: Int) {
    // Required for React Native NativeEventEmitter compatibility.
  }

  private fun emitProgress(job: String, current: Int, total: Int) {
    try {
      val map = Arguments.createMap().apply {
        putString("job", job)
        putInt("current", current)
        putInt("total", max(1, total))
        putInt("percent", ((current.toFloat() / max(1, total)) * 100f).roundToInt().coerceIn(0, 100))
      }
      reactContext
        .getJSModule(DeviceEventManagerModule.RCTDeviceEventEmitter::class.java)
        .emit("ToolKliqProgress", map)
    } catch (_: Exception) {
    }
  }

  override fun getName(): String = "ImageEngineModule"

  override fun invalidate() {
    executor.shutdownNow()
    super.invalidate()
  }

  @ReactMethod
  fun getImageMetadata(uriString: String, promise: Promise) {
    executor.execute {
      try {
        val uri = parseUri(uriString)
        val originalBytes = resolveByteLength(uri)
        val bounds = BitmapFactory.Options().apply { inJustDecodeBounds = true }
        openStream(uri)?.use { BitmapFactory.decodeStream(it, null, bounds) }
        val orientation = readExifOrientation(uri)
        val swapped =
          orientation == ExifInterface.ORIENTATION_ROTATE_90 ||
            orientation == ExifInterface.ORIENTATION_ROTATE_270 ||
            orientation == ExifInterface.ORIENTATION_TRANSPOSE ||
            orientation == ExifInterface.ORIENTATION_TRANSVERSE

        val width = if (swapped) bounds.outHeight else bounds.outWidth
        val height = if (swapped) bounds.outWidth else bounds.outHeight

        val result = Arguments.createMap().apply {
          putDouble("bytes", originalBytes.toDouble())
          putInt("width", max(0, width))
          putInt("height", max(0, height))
          putString("mimeType", bounds.outMimeType ?: "image/jpeg")
        }
        promise.resolve(result)
      } catch (e: Exception) {
        promise.reject("IMAGE_META_ERROR", e.message ?: "Failed to read image metadata", e)
      }
    }
  }

  @ReactMethod
  fun processImage(options: ReadableMap, promise: Promise) {
    executor.execute {
      var decoded: Bitmap? = null
      var working: Bitmap? = null
      try {
        val uriString = options.getString("uri")
          ?: throw IllegalArgumentException("Image URI is required")
        val uri = parseUri(uriString)
        val formatStr = (options.getString("outputFormat") ?: "JPEG").uppercase()
        val cropToExact = if (options.hasKey("cropToExact")) options.getBoolean("cropToExact") else true
        val targetWidth = if (options.hasKey("targetWidth") && !options.isNull("targetWidth")) {
          options.getInt("targetWidth")
        } else 0
        val targetHeight = if (options.hasKey("targetHeight") && !options.isNull("targetHeight")) {
          options.getInt("targetHeight")
        } else 0
        val minKB = if (options.hasKey("minKB") && !options.isNull("minKB")) {
          options.getDouble("minKB")
        } else 0.0
        val maxKB = if (options.hasKey("maxKB") && !options.isNull("maxKB")) {
          options.getDouble("maxKB")
        } else 0.0
        val targetKB = if (options.hasKey("targetKB") && !options.isNull("targetKB")) {
          options.getDouble("targetKB")
        } else 0.0
        val stampName = if (options.hasKey("stampName") && !options.isNull("stampName")) {
          options.getString("stampName")?.trim().orEmpty()
        } else ""
        val stampDate = if (options.hasKey("stampDate") && !options.isNull("stampDate")) {
          options.getString("stampDate")?.trim().orEmpty()
        } else ""
        val customFileName = if (options.hasKey("outputFileName") && !options.isNull("outputFileName")) {
          options.getString("outputFileName")?.trim().orEmpty()
        } else ""
        val enhanceMode = if (options.hasKey("enhance") && !options.isNull("enhance")) {
          options.getString("enhance")?.lowercase().orEmpty()
        } else "none"
        val qualityOverride = if (options.hasKey("quality") && !options.isNull("quality")) {
          options.getInt("quality").coerceIn(10, 100)
        } else 0
        val preserveAlpha =
          formatStr == "PNG" &&
            (!options.hasKey("preserveAlpha") || options.getBoolean("preserveAlpha"))

        val originalBytes = resolveByteLength(uri)

        // Step 1: Read bounds without loading bitmap pixels into memory.
        val boundsOpts = BitmapFactory.Options().apply { inJustDecodeBounds = true }
        openStream(uri)?.use { BitmapFactory.decodeStream(it, null, boundsOpts) }

        val orientation = readExifOrientation(uri)
        val swapped =
          orientation == ExifInterface.ORIENTATION_ROTATE_90 ||
            orientation == ExifInterface.ORIENTATION_ROTATE_270 ||
            orientation == ExifInterface.ORIENTATION_TRANSPOSE ||
            orientation == ExifInterface.ORIENTATION_TRANSVERSE

        var originalWidth = if (swapped) boundsOpts.outHeight else boundsOpts.outWidth
        var originalHeight = if (swapped) boundsOpts.outWidth else boundsOpts.outHeight

        // Step 2: Modern ImageDecoder (API 28+) decodes HEIC, HEIF, AVIF (API 31+), GIF, DNG, BMP, WebP, PNG, JPG
        // with automatic EXIF rotation & memory-guarded target size (max 1600 px).
        val maxDecodeEdge = 1600
        var usedImageDecoder = false
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
          try {
            val source = if (uri.scheme == "file" || uri.scheme == null) {
              ImageDecoder.createSource(File(uri.path ?: uri.toString()))
            } else {
              ImageDecoder.createSource(reactContext.contentResolver, uri)
            }
            decoded = ImageDecoder.decodeBitmap(source) { decoder, info, _ ->
              decoder.allocator = ImageDecoder.ALLOCATOR_SOFTWARE
              val w = info.size.width
              val h = info.size.height
              if (originalWidth <= 0 || originalHeight <= 0) {
                originalWidth = w
                originalHeight = h
              }
              val maxSide = max(w, h)
              if (maxSide > maxDecodeEdge) {
                val scale = maxDecodeEdge.toFloat() / maxSide.toFloat()
                decoder.setTargetSize(
                  max(1, (w * scale).roundToInt()),
                  max(1, (h * scale).roundToInt()),
                )
              }
            }
            usedImageDecoder = true
          } catch (_: Exception) {
            usedImageDecoder = false
          }
        }

        if (!usedImageDecoder) {
          if (boundsOpts.outWidth <= 0 || boundsOpts.outHeight <= 0) {
            throw IllegalStateException("Unsupported or unreadable image format on this Android version")
          }
          val useRgb565 = formatStr == "JPEG" && !options.hasKey("stampName") && !options.hasKey("stampDate")
          val decodeOpts = BitmapFactory.Options().apply {
            inSampleSize = computeInSampleSize(boundsOpts.outWidth, boundsOpts.outHeight, maxDecodeEdge)
            inPreferredConfig = if (useRgb565) Bitmap.Config.RGB_565 else Bitmap.Config.ARGB_8888
          }
          decoded = openStream(uri)?.use { BitmapFactory.decodeStream(it, null, decodeOpts) }
            ?: throw IllegalStateException("Failed to decode image")
        }

        // Step 3: Fix EXIF rotation (ImageDecoder already applies orientation automatically).
        working = if (usedImageDecoder) {
          decoded
        } else {
          applyExifOrientation(decoded!!, orientation)
        }
        if (working !== decoded) {
          decoded?.recycle()
          decoded = null
        }

        // Step 3b: Optional native ColorMatrix enhancement (auto, clarity/doc crisp, bw, vivid).
        if (enhanceMode != "none" && enhanceMode.isNotEmpty()) {
          val enhanced = applyEnhancement(working!!, enhanceMode)
          if (enhanced !== working) {
            working.recycle()
            working = enhanced
          }
        }

        // Step 4: Optional exact resize / center-crop.
        if (targetWidth > 0 && targetHeight > 0) {
          val resized = if (cropToExact) {
            centerCropAndScale(working!!, targetWidth, targetHeight, preserveAlpha)
          } else {
            fitScale(working!!, targetWidth, targetHeight)
          }
          if (resized !== working) {
            working.recycle()
            working = resized
          }
        }

        // Step 5: Optional white bottom strip with candidate Name & Date of Photo (DOP).
        val hasStamp = stampName.isNotEmpty() || stampDate.isNotEmpty()
        if (hasStamp) {
          val stamped = drawDopStamp(working!!, stampName, stampDate)
          if (stamped !== working) {
            working.recycle()
            working = stamped
          }
        }

        // Step 5b: Flatten alpha onto white when Transparent PNG is disabled (even without resize).
        if (formatStr == "PNG" && !preserveAlpha) {
          val opaque = Bitmap.createBitmap(working!!.width, working.height, Bitmap.Config.ARGB_8888)
          val c = Canvas(opaque)
          c.drawColor(Color.WHITE)
          c.drawBitmap(working, 0f, 0f, null)
          working.recycle()
          working = opaque
        }

        // Step 6: Format conversion (JPEG, PNG, WEBP, BMP, ICO) + compression loop.
        val workBmp = working!!
        val (outBytes, outW, outH, outExt, outMime, outLabel, outQuality, scaledDown) = when (formatStr) {
          "BMP" -> {
            val bmpBytes = encodeBmp24(workBmp)
            OctupleResult(bmpBytes, workBmp.width, workBmp.height, "bmp", "image/bmp", "BMP", 100, false)
          }
          "ICO" -> {
            val ico = encodeIco(workBmp)
            OctupleResult(ico.bytes, ico.width, ico.height, "ico", "image/x-icon", "ICO", 100, ico.scaled)
          }
          else -> {
            val formatInfo = resolveFormat(formatStr)
            val compressed = if (qualityOverride > 0 && formatInfo.isLossy) {
              val bos = ByteArrayOutputStream(65536)
              CompressResult(
                encodeBitmap(workBmp, formatInfo.compressFormat, qualityOverride, bos),
                workBmp.width,
                workBmp.height,
                qualityOverride,
                false,
              )
            } else {
              val effectiveMaxBytes = when {
                maxKB > 0 -> (maxKB * 1024).roundToInt()
                targetKB > 0 -> (targetKB * 1024).roundToInt()
                else -> 0
              }
              val effectiveMinBytes = if (minKB > 0) (minKB * 1024).roundToInt() else 0
              compressToTarget(
                source = workBmp,
                format = formatInfo.compressFormat,
                isLossy = formatInfo.isLossy,
                minBytes = effectiveMinBytes,
                maxBytes = effectiveMaxBytes,
                preferredBytes = if (targetKB > 0) (targetKB * 1024).roundToInt() else effectiveMaxBytes,
              )
            }
            OctupleResult(
              compressed.bytes,
              compressed.width,
              compressed.height,
              formatInfo.extension,
              formatInfo.mimeType,
              formatInfo.label,
              compressed.quality,
              compressed.scaledDown,
            )
          }
        }

        val workDir = File(reactContext.cacheDir, "toolkliq_work").apply { mkdirs() }
        val fileName = if (customFileName.isNotEmpty()) {
          customFileName
        } else {
          "ToolKliq_${System.currentTimeMillis()}.$outExt"
        }
        val outFile = File(workDir, fileName)
        FileOutputStream(outFile).use { fos ->
          fos.write(outBytes)
          fos.flush()
        }

        val result = Arguments.createMap().apply {
          putString("outputPath", outFile.absolutePath)
          putString("outputUri", Uri.fromFile(outFile).toString())
          putString("fileName", outFile.name)
          putString("mimeType", outMime)
          putDouble("originalBytes", originalBytes.toDouble())
          putDouble("outputBytes", outFile.length().toDouble())
          putInt("originalWidth", originalWidth)
          putInt("originalHeight", originalHeight)
          putInt("width", outW)
          putInt("height", outH)
          putString("format", outLabel)
          putInt("qualityUsed", outQuality)
          putBoolean("scaledDown", scaledDown)
        }
        promise.resolve(result)
      } catch (e: OutOfMemoryError) {
        promise.reject("IMAGE_OOM", "Image is too large to process safely in memory", e)
      } catch (e: Exception) {
        promise.reject("IMAGE_PROCESS_ERROR", e.message ?: "Failed to process image", e)
      } finally {
        try {
          if (working != null && !working.isRecycled) working.recycle()
        } catch (_: Exception) {}
        try {
          if (decoded != null && !decoded.isRecycled) decoded.recycle()
        } catch (_: Exception) {}
      }
    }
  }

  private data class FormatInfo(
    val compressFormat: Bitmap.CompressFormat,
    val extension: String,
    val mimeType: String,
    val label: String,
    val isLossy: Boolean,
  )

  private data class CompressResult(
    val bytes: ByteArray,
    val width: Int,
    val height: Int,
    val quality: Int,
    val scaledDown: Boolean,
  )

  private fun resolveFormat(raw: String): FormatInfo {
    return when (raw) {
      "PNG" -> FormatInfo(Bitmap.CompressFormat.PNG, "png", "image/png", "PNG", false)
      "WEBP" -> {
        val webpFmt = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
          Bitmap.CompressFormat.WEBP_LOSSY
        } else {
          @Suppress("DEPRECATION")
          Bitmap.CompressFormat.WEBP
        }
        FormatInfo(webpFmt, "webp", "image/webp", "WEBP", true)
      }
      else -> FormatInfo(Bitmap.CompressFormat.JPEG, "jpg", "image/jpeg", "JPEG", true)
    }
  }

  private fun compressToTarget(
    source: Bitmap,
    format: Bitmap.CompressFormat,
    isLossy: Boolean,
    minBytes: Int,
    maxBytes: Int,
    preferredBytes: Int,
  ): CompressResult {
    // No size constraint requested — use crisp default quality.
    if (maxBytes <= 0 && minBytes <= 0) {
      val q = if (isLossy) 90 else 100
      return CompressResult(
        encodeBitmap(source, format, q, ByteArrayOutputStream(65536)),
        source.width,
        source.height,
        q,
        false,
      )
    }

    var current = source
    var ownsCurrent = false
    var scaledDown = false
    val reusableBos = ByteArrayOutputStream(65536)

    try {
      for (attempt in 0..6) {
        if (!isLossy) {
          val pngBytes = encodeBitmap(current, format, 100, reusableBos)
          if (maxBytes <= 0 || pngBytes.size <= maxBytes || min(current.width, current.height) <= 48) {
            return CompressResult(pngBytes, current.width, current.height, 100, scaledDown)
          }
        } else {
          // Fast-path 1: Check upper quality first (skips binary search for small photos/signatures).
          val highBytes = encodeBitmap(current, format, 96, reusableBos)
          if (maxBytes <= 0 || highBytes.size <= maxBytes) {
            val bestBytes = if (minBytes > 0 && highBytes.size < minBytes) {
              val maxBytesArr = encodeBitmap(current, format, 100, reusableBos)
              val chosen = if (maxBytes <= 0 || maxBytesArr.size <= maxBytes) maxBytesArr else highBytes
              val chosenQ = if (chosen === maxBytesArr) 100 else 96
              val padded = if (format == Bitmap.CompressFormat.JPEG && chosen.size < minBytes) {
                padJpegToTarget(chosen, minBytes, maxBytes)
              } else {
                chosen
              }
              return CompressResult(padded, current.width, current.height, chosenQ, scaledDown)
            } else {
              highBytes
            }
            return CompressResult(bestBytes, current.width, current.height, 96, scaledDown)
          }

          // Fast-path 2: Check floor quality (jumps straight to downscale if even Q10 is over limit).
          val lowBytes = encodeBitmap(current, format, 10, reusableBos)
          if (lowBytes.size > maxBytes) {
            val nextW = (current.width * 0.85f).roundToInt()
            val nextH = (current.height * 0.85f).roundToInt()
            if (nextW < 48 || nextH < 48) {
              return CompressResult(lowBytes, current.width, current.height, 10, scaledDown)
            }
            val downscaled = Bitmap.createScaledBitmap(current, nextW, nextH, true)
            if (ownsCurrent && current !== source && !current.isRecycled) {
              current.recycle()
            }
            current = downscaled
            ownsCurrent = true
            scaledDown = true
            continue
          }

          // Binary search quality between 11 and 95 (guaranteed bracket: lowBytes <= maxBytes < highBytes).
          var low = 11
          var high = 95
          var bestUnderBytes = lowBytes
          var bestUnderQuality = 10

          while (low <= high) {
            val mid = (low + high) / 2
            val candidate = encodeBitmap(current, format, mid, reusableBos)
            if (candidate.size <= maxBytes) {
              bestUnderBytes = candidate
              bestUnderQuality = mid
              // Early exit when we already land comfortably inside the upper sweet spot [90%..100%] of maxBytes.
              if (candidate.size >= maxBytes * 0.92 && (minBytes <= 0 || candidate.size >= minBytes)) {
                return CompressResult(candidate, current.width, current.height, mid, scaledDown)
              }
              low = mid + 1
            } else {
              high = mid - 1
            }
          }

          val finalBytes = if (
            format == Bitmap.CompressFormat.JPEG &&
            minBytes > 0 &&
            bestUnderBytes.size < minBytes
          ) {
            padJpegToTarget(bestUnderBytes, minBytes, maxBytes)
          } else {
            bestUnderBytes
          }
          return CompressResult(finalBytes, current.width, current.height, bestUnderQuality, scaledDown)
        }

        // Lossless PNG still over maxBytes — 0.85x dimension fallback.
        val nextW = (current.width * 0.85f).roundToInt()
        val nextH = (current.height * 0.85f).roundToInt()
        if (nextW < 48 || nextH < 48) {
          return CompressResult(
            encodeBitmap(current, format, 100, reusableBos),
            current.width,
            current.height,
            100,
            scaledDown,
          )
        }
        val downscaled = Bitmap.createScaledBitmap(current, nextW, nextH, true)
        if (ownsCurrent && current !== source && !current.isRecycled) {
          current.recycle()
        }
        current = downscaled
        ownsCurrent = true
        scaledDown = true
      }

      val finalQ = if (isLossy) 10 else 100
      return CompressResult(
        encodeBitmap(current, format, finalQ, reusableBos),
        current.width,
        current.height,
        finalQ,
        scaledDown,
      )
    } finally {
      if (ownsCurrent && current !== source && !current.isRecycled) {
        current.recycle()
      }
    }
  }

  private fun encodeBitmap(
    bitmap: Bitmap,
    format: Bitmap.CompressFormat,
    quality: Int,
    bos: ByteArrayOutputStream,
  ): ByteArray {
    bos.reset()
    bitmap.compress(format, quality.coerceIn(1, 100), bos)
    return bos.toByteArray()
  }

  /**
   * Standards-compliant ISO/IEC 10918-1 JPEG COM (0xFF 0xFE) padding right after SOI (0xFF 0xD8).
   * Ensures tiny exam images (e.g. 140x60 SSC Signature) meet strict portal minimum KB limits
   * with exact pixel dimensions and zero visual distortion.
   */
  private fun padJpegToTarget(jpeg: ByteArray, minBytes: Int, maxBytes: Int): ByteArray {
    if (jpeg.size < 4 || jpeg[0] != 0xFF.toByte() || jpeg[1] != 0xD8.toByte()) {
      return jpeg
    }
    val safeTarget = if (maxBytes > minBytes) {
      min(maxBytes, minBytes + min(1024, (maxBytes - minBytes) / 4))
    } else {
      minBytes
    }
    val needed = safeTarget - jpeg.size
    if (needed < 4) {
      return jpeg
    }
    val out = ByteArrayOutputStream(jpeg.size + needed)
    out.write(jpeg, 0, 2) // SOI marker
    var remaining = needed
    while (remaining >= 4) {
      val segTotal = when {
        remaining > 65535 && remaining - 65535 < 4 -> 65530
        else -> min(remaining, 65535)
      }
      val payloadLen = segTotal - 4
      val lengthField = payloadLen + 2
      out.write(0xFF)
      out.write(0xFE) // COM marker
      out.write((lengthField ushr 8) and 0xFF)
      out.write(lengthField and 0xFF)
      for (i in 0 until payloadLen) {
        out.write(0x20) // harmless ASCII space
      }
      remaining -= segTotal
    }
    out.write(jpeg, 2, jpeg.size - 2)
    return out.toByteArray()
  }

  private fun drawDopStamp(source: Bitmap, name: String, date: String): Bitmap {
    val width = source.width
    val height = source.height
    val hasBoth = name.isNotEmpty() && date.isNotEmpty()
    val stripHeight = max(34, (height * (if (hasBoth) 0.19f else 0.13f)).roundToInt())
    val photoHeight = max(48, height - stripHeight)

    val result = Bitmap.createBitmap(width, height, Bitmap.Config.ARGB_8888)
    val canvas = Canvas(result)
    canvas.drawColor(Color.WHITE)

    // Draw top portion with aspect-preserving center-crop so faces are never vertically squished.
    val srcRatio = source.width.toFloat() / source.height.toFloat()
    val dstRatio = width.toFloat() / photoHeight.toFloat()
    val srcRect = if (srcRatio > dstRatio) {
      val cropW = (source.height * dstRatio).roundToInt().coerceAtMost(source.width)
      val x = (source.width - cropW) / 2
      Rect(x, 0, x + cropW, source.height)
    } else {
      val cropH = (source.width / dstRatio).roundToInt().coerceAtMost(source.height)
      // Favor upper-center framing slightly so heads are preserved cleanly.
      val y = ((source.height - cropH) * 0.35f).roundToInt().coerceIn(0, source.height - cropH)
      Rect(0, y, source.width, y + cropH)
    }
    val dstRect = Rect(0, 0, width, photoHeight)
    val imagePaint = Paint(Paint.FILTER_BITMAP_FLAG or Paint.ANTI_ALIAS_FLAG)
    canvas.drawBitmap(source, srcRect, dstRect, imagePaint)

    // Subtle hairline separator.
    val linePaint = Paint().apply {
      color = Color.parseColor("#CBD5E1")
      strokeWidth = 1f
    }
    canvas.drawLine(0f, photoHeight.toFloat(), width.toFloat(), photoHeight.toFloat(), linePaint)

    val textPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
      color = Color.BLACK
      textAlign = Paint.Align.CENTER
      typeface = Typeface.create(Typeface.SANS_SERIF, Typeface.BOLD)
    }

    val maxTextWidth = width * 0.92f
    val line1 = name.uppercase()
    val line2 = if (date.isNotEmpty()) "DOP: $date" else ""

    if (hasBoth) {
      textPaint.textSize = fitTextSize(line1, maxTextWidth, stripHeight * 0.34f, 8f)
      val y1 = photoHeight + stripHeight * 0.42f
      canvas.drawText(line1, width / 2f, y1, textPaint)

      textPaint.typeface = Typeface.create(Typeface.SANS_SERIF, Typeface.NORMAL)
      textPaint.textSize = fitTextSize(line2, maxTextWidth, stripHeight * 0.30f, 7.5f)
      val y2 = photoHeight + stripHeight * 0.80f
      canvas.drawText(line2, width / 2f, y2, textPaint)
    } else {
      val single = if (line1.isNotEmpty()) line1 else line2
      textPaint.textSize = fitTextSize(single, maxTextWidth, stripHeight * 0.46f, 8f)
      val baseline = photoHeight + stripHeight / 2f - (textPaint.descent() + textPaint.ascent()) / 2f
      canvas.drawText(single, width / 2f, baseline, textPaint)
    }

    return result
  }

  private fun fitTextSize(text: String, maxWidth: Float, initialSize: Float, minSize: Float): Float {
    val paint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
      textSize = initialSize
      typeface = Typeface.create(Typeface.SANS_SERIF, Typeface.BOLD)
    }
    var size = initialSize
    while (size > minSize && paint.measureText(text) > maxWidth) {
      size -= 0.5f
      paint.textSize = size
    }
    return size
  }

  private fun centerCropAndScale(
    source: Bitmap,
    targetW: Int,
    targetH: Int,
    preserveAlpha: Boolean = false,
  ): Bitmap {
    val srcW = source.width
    val srcH = source.height
    if (srcW == targetW && srcH == targetH) {
      return source
    }
    val srcRatio = srcW.toFloat() / srcH.toFloat()
    val dstRatio = targetW.toFloat() / targetH.toFloat()

    val cropRect = if (srcRatio > dstRatio) {
      val cropW = (srcH * dstRatio).roundToInt().coerceAtMost(srcW)
      val x = (srcW - cropW) / 2
      Rect(x, 0, x + cropW, srcH)
    } else {
      val cropH = (srcW / dstRatio).roundToInt().coerceAtMost(srcH)
      val y = (srcH - cropH) / 2
      Rect(0, y, srcW, y + cropH)
    }

    val output = Bitmap.createBitmap(targetW, targetH, Bitmap.Config.ARGB_8888)
    val canvas = Canvas(output)
    if (!preserveAlpha) {
      canvas.drawColor(Color.WHITE)
    }
    val paint = Paint(Paint.FILTER_BITMAP_FLAG or Paint.ANTI_ALIAS_FLAG)
    canvas.drawBitmap(source, cropRect, Rect(0, 0, targetW, targetH), paint)
    return output
  }

  /**
   * Stitches 2+ images into a single Long Merged Image (vertical or horizontal) offline.
   */
  @ReactMethod
  fun stitchImages(uris: ReadableArray, options: ReadableMap?, promise: Promise) {
    cancelRequested.set(false)
    executor.execute {
      val decodedList = ArrayList<Bitmap>()
      var outBmp: Bitmap? = null
      try {
        if (uris.size() < 2) {
          throw IllegalArgumentException("Select at least 2 images to stitch")
        }
        val direction = (options?.getString("direction") ?: "vertical").lowercase()
        val isHorizontal = direction == "horizontal"
        val gapPx = if (options != null && options.hasKey("gapPx")) {
          options.getInt("gapPx").coerceIn(0, 48)
        } else 0
        val formatStr = (options?.getString("outputFormat") ?: "JPEG").uppercase()
        val quality = if (options != null && options.hasKey("quality")) {
          options.getInt("quality").coerceIn(40, 100)
        } else 88
        val customName = options?.getString("outputFileName")?.trim().orEmpty()

        val maxCrossEdge = 1080
        var totalInputBytes = 0L

        for (i in 0 until uris.size()) {
          if (cancelRequested.get()) {
            promise.reject("JOB_CANCELLED", "Stitching cancelled")
            return@execute
          }
          val uStr = uris.getString(i) ?: continue
          val u = parseUri(uStr)
          totalInputBytes += resolveByteLength(u)
          val bmp = decodeSimpleBitmap(u, maxCrossEdge)
            ?: throw IllegalStateException("Failed to decode image ${i + 1}")
          decodedList.add(bmp)
          emitProgress("stitch_images", i + 1, uris.size())
        }

        if (decodedList.size < 2) {
          throw IllegalStateException("Need at least 2 readable images")
        }

        val totalGap = gapPx * (decodedList.size - 1)
        val outW: Int
        val outH: Int
        if (isHorizontal) {
          val refH = min(maxCrossEdge, decodedList.maxOf { it.height })
          var sumW = totalGap
          for (b in decodedList) {
            sumW += max(1, (b.width * (refH.toFloat() / b.height)).roundToInt())
          }
          if (sumW > 8000) {
            val fit = (8000 - totalGap).toFloat() / max(1, sumW - totalGap)
            outW = 8000
            outH = max(1, (refH * fit).roundToInt())
          } else {
            outW = max(1, sumW)
            outH = refH
          }
        } else {
          val refW = min(maxCrossEdge, decodedList.maxOf { it.width })
          var sumH = totalGap
          for (b in decodedList) {
            sumH += max(1, (b.height * (refW.toFloat() / b.width)).roundToInt())
          }
          if (sumH > 10000) {
            val fit = (10000 - totalGap).toFloat() / max(1, sumH - totalGap)
            outW = max(1, (refW * fit).roundToInt())
            outH = 10000
          } else {
            outW = refW
            outH = max(1, sumH)
          }
        }

        val stitchPreserveAlpha =
          formatStr == "PNG" &&
            (options == null || !options.hasKey("preserveAlpha") || options.getBoolean("preserveAlpha"))
        outBmp = Bitmap.createBitmap(outW, outH, Bitmap.Config.ARGB_8888)
        val canvas = Canvas(outBmp)
        if (!stitchPreserveAlpha) {
          canvas.drawColor(Color.WHITE)
        }
        val paint = Paint(Paint.FILTER_BITMAP_FLAG or Paint.ANTI_ALIAS_FLAG)
        var cursor = 0f
        for (b in decodedList) {
          if (isHorizontal) {
            val drawW = b.width * (outH.toFloat() / b.height)
            canvas.drawBitmap(b, null, android.graphics.RectF(cursor, 0f, cursor + drawW, outH.toFloat()), paint)
            cursor += drawW + gapPx
          } else {
            val drawH = b.height * (outW.toFloat() / b.width)
            canvas.drawBitmap(b, null, android.graphics.RectF(0f, cursor, outW.toFloat(), cursor + drawH), paint)
            cursor += drawH + gapPx
          }
          if (!b.isRecycled) b.recycle()
        }
        decodedList.clear()

        val fmtInfo = resolveFormat(formatStr)
        val workDir = File(reactContext.cacheDir, "toolkliq_work").apply { mkdirs() }
        val fileName = if (customName.isNotEmpty()) {
          customName
        } else {
          "ToolKliq_Long_${System.currentTimeMillis()}.${fmtInfo.extension}"
        }
        val outFile = File(workDir, fileName)
        FileOutputStream(outFile).use { fos ->
          outBmp.compress(fmtInfo.compressFormat, if (fmtInfo.isLossy) quality else 100, fos)
          fos.flush()
        }

        promise.resolve(
          Arguments.createMap().apply {
            putString("outputPath", outFile.absolutePath)
            putString("outputUri", Uri.fromFile(outFile).toString())
            putString("fileName", outFile.name)
            putString("mimeType", fmtInfo.mimeType)
            putDouble("originalBytes", totalInputBytes.toDouble())
            putDouble("outputBytes", outFile.length().toDouble())
            putInt("width", outW)
            putInt("height", outH)
            putString("format", fmtInfo.label)
            putInt("qualityUsed", if (fmtInfo.isLossy) quality else 100)
          },
        )
      } catch (e: OutOfMemoryError) {
        promise.reject("STITCH_OOM", "Images are too tall/wide to merge safely in memory", e)
      } catch (e: Exception) {
        promise.reject("STITCH_ERROR", e.message ?: "Failed to stitch images", e)
      } finally {
        for (b in decodedList) {
          try { if (!b.isRecycled) b.recycle() } catch (_: Exception) {}
        }
        try { if (outBmp != null && !outBmp.isRecycled) outBmp.recycle() } catch (_: Exception) {}
      }
    }
  }

  /**
   * Batch converts multiple images with live progress events and cancellation support.
   */
  @ReactMethod
  fun batchProcessImages(uris: ReadableArray, options: ReadableMap?, promise: Promise) {
    cancelRequested.set(false)
    executor.execute {
      try {
        if (uris.size() == 0) {
          throw IllegalArgumentException("Select at least 1 image")
        }
        val formatStr = (options?.getString("outputFormat") ?: "JPEG").uppercase()
        val enhanceMode = options?.getString("enhance")?.lowercase().orEmpty().ifEmpty { "none" }
        val quality = if (options != null && options.hasKey("quality")) {
          options.getInt("quality").coerceIn(20, 100)
        } else 85
        val preserveAlpha =
          formatStr == "PNG" &&
            (options == null || !options.hasKey("preserveAlpha") || options.getBoolean("preserveAlpha"))
        val prefix = options?.getString("filePrefix")?.trim()?.takeIf { it.isNotEmpty() } ?: "ToolKliq_Batch"

        val fmtInfo = resolveFormat(formatStr)
        val workDir = File(reactContext.cacheDir, "toolkliq_work").apply { mkdirs() }
        val stamp = System.currentTimeMillis()
        val bos = ByteArrayOutputStream(65536)

        val outputPaths = Arguments.createArray()
        val outputUris = Arguments.createArray()
        val fileNames = Arguments.createArray()
        var totalInputBytes = 0L
        var totalOutputBytes = 0L
        var firstFile: File? = null
        var firstW = 0
        var firstH = 0

        for (i in 0 until uris.size()) {
          if (cancelRequested.get()) {
            promise.reject("JOB_CANCELLED", "Batch conversion cancelled")
            return@execute
          }
          val uStr = uris.getString(i) ?: continue
          val u = parseUri(uStr)
          totalInputBytes += resolveByteLength(u)

          var bmp = decodeSimpleBitmap(u, 1600)
            ?: throw IllegalStateException("Failed to decode image ${i + 1}")
          try {
            if (enhanceMode != "none") {
              val enh = applyEnhancement(bmp, enhanceMode)
              if (enh !== bmp) {
                bmp.recycle()
                bmp = enh
              }
            }
            if (!preserveAlpha && formatStr == "PNG") {
              val opaque = Bitmap.createBitmap(bmp.width, bmp.height, Bitmap.Config.ARGB_8888)
              val c = Canvas(opaque)
              c.drawColor(Color.WHITE)
              c.drawBitmap(bmp, 0f, 0f, null)
              bmp.recycle()
              bmp = opaque
            }

            val bytes = encodeBitmap(bmp, fmtInfo.compressFormat, if (fmtInfo.isLossy) quality else 100, bos)
            val outFile = File(workDir, "${prefix}_${i + 1}_$stamp.${fmtInfo.extension}")
            FileOutputStream(outFile).use { fos ->
              fos.write(bytes)
              fos.flush()
            }
            outputPaths.pushString(outFile.absolutePath)
            outputUris.pushString(Uri.fromFile(outFile).toString())
            fileNames.pushString(outFile.name)
            totalOutputBytes += outFile.length()
            if (firstFile == null) {
              firstFile = outFile
              firstW = bmp.width
              firstH = bmp.height
            }
          } finally {
            if (!bmp.isRecycled) bmp.recycle()
          }
          emitProgress("batch_images", i + 1, uris.size())
        }

        val first = firstFile ?: throw IllegalStateException("No images processed")
        promise.resolve(
          Arguments.createMap().apply {
            putArray("outputPaths", outputPaths)
            putArray("outputUris", outputUris)
            putArray("fileNames", fileNames)
            putString("firstOutputPath", first.absolutePath)
            putString("firstOutputUri", Uri.fromFile(first).toString())
            putString("firstFileName", first.name)
            putString("mimeType", fmtInfo.mimeType)
            putDouble("originalBytes", totalInputBytes.toDouble())
            putDouble("totalOutputBytes", totalOutputBytes.toDouble())
            putInt("count", outputPaths.size())
            putInt("width", firstW)
            putInt("height", firstH)
            putString("format", fmtInfo.label)
          },
        )
      } catch (e: OutOfMemoryError) {
        promise.reject("BATCH_OOM", "Out of memory during batch conversion", e)
      } catch (e: Exception) {
        promise.reject("BATCH_ERROR", e.message ?: "Batch conversion failed", e)
      }
    }
  }

  private fun decodeSimpleBitmap(uri: Uri, maxEdge: Int): Bitmap? {
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
      try {
        val src = if (uri.scheme == "file" || uri.scheme == null) {
          ImageDecoder.createSource(File(uri.path ?: uri.toString()))
        } else {
          ImageDecoder.createSource(reactContext.contentResolver, uri)
        }
        return ImageDecoder.decodeBitmap(src) { decoder, info, _ ->
          decoder.allocator = ImageDecoder.ALLOCATOR_SOFTWARE
          val maxSide = max(info.size.width, info.size.height)
          if (maxSide > maxEdge) {
            val s = maxEdge.toFloat() / maxSide.toFloat()
            decoder.setTargetSize(
              max(1, (info.size.width * s).roundToInt()),
              max(1, (info.size.height * s).roundToInt()),
            )
          }
        }
      } catch (_: Exception) {
        // Fallback below
      }
    }
    val bounds = BitmapFactory.Options().apply { inJustDecodeBounds = true }
    openStream(uri)?.use { BitmapFactory.decodeStream(it, null, bounds) }
    if (bounds.outWidth <= 0 || bounds.outHeight <= 0) return null
    val opts = BitmapFactory.Options().apply {
      inSampleSize = computeInSampleSize(bounds.outWidth, bounds.outHeight, maxEdge)
      inPreferredConfig = Bitmap.Config.ARGB_8888
    }
    val raw = openStream(uri)?.use { BitmapFactory.decodeStream(it, null, opts) } ?: return null
    val orientation = readExifOrientation(uri)
    val rotated = applyExifOrientation(raw, orientation)
    if (rotated !== raw) raw.recycle()
    return rotated
  }

  private fun fitScale(source: Bitmap, maxW: Int, maxH: Int): Bitmap {
    val scale = min(maxW.toFloat() / source.width, maxH.toFloat() / source.height)
    if (scale >= 1f && source.width == maxW && source.height == maxH) {
      return source
    }
    val outW = max(1, (source.width * scale).roundToInt())
    val outH = max(1, (source.height * scale).roundToInt())
    return Bitmap.createScaledBitmap(source, outW, outH, true)
  }

  private fun applyExifOrientation(bitmap: Bitmap, orientation: Int): Bitmap {
    val matrix = Matrix()
    when (orientation) {
      ExifInterface.ORIENTATION_ROTATE_90 -> matrix.postRotate(90f)
      ExifInterface.ORIENTATION_ROTATE_180 -> matrix.postRotate(180f)
      ExifInterface.ORIENTATION_ROTATE_270 -> matrix.postRotate(270f)
      ExifInterface.ORIENTATION_FLIP_HORIZONTAL -> matrix.preScale(-1f, 1f)
      ExifInterface.ORIENTATION_FLIP_VERTICAL -> matrix.preScale(1f, -1f)
      ExifInterface.ORIENTATION_TRANSPOSE -> {
        matrix.postRotate(90f)
        matrix.postScale(-1f, 1f)
      }
      ExifInterface.ORIENTATION_TRANSVERSE -> {
        matrix.postRotate(270f)
        matrix.postScale(-1f, 1f)
      }
      else -> return bitmap
    }
    return Bitmap.createBitmap(bitmap, 0, 0, bitmap.width, bitmap.height, matrix, true)
  }

  private fun readExifOrientation(uri: Uri): Int {
    return try {
      openStream(uri)?.use { stream ->
        ExifInterface(stream).getAttributeInt(
          ExifInterface.TAG_ORIENTATION,
          ExifInterface.ORIENTATION_NORMAL,
        )
      } ?: ExifInterface.ORIENTATION_NORMAL
    } catch (_: Exception) {
      ExifInterface.ORIENTATION_NORMAL
    }
  }

  private fun computeInSampleSize(width: Int, height: Int, maxEdge: Int): Int {
    var inSampleSize = 1
    var halfW = width
    var halfH = height
    while (max(halfW, halfH) > maxEdge * 2) {
      inSampleSize *= 2
      halfW /= 2
      halfH /= 2
    }
    return inSampleSize
  }

  private fun resolveByteLength(uri: Uri): Long {
    return try {
      if (uri.scheme == "file" || uri.scheme == null) {
        val file = File(uri.path ?: uri.toString())
        if (file.exists()) file.length() else 0L
      } else {
        reactContext.contentResolver.openAssetFileDescriptor(uri, "r")?.use { afd ->
          if (afd.length >= 0) afd.length else 0L
        } ?: 0L
      }
    } catch (_: Exception) {
      0L
    }
  }

  private fun openStream(uri: Uri): InputStream? {
    return if (uri.scheme == "file" || uri.scheme == null) {
      FileInputStream(File(uri.path ?: uri.toString()))
    } else {
      reactContext.contentResolver.openInputStream(uri)
    }
  }

  private data class OctupleResult(
    val bytes: ByteArray,
    val width: Int,
    val height: Int,
    val extension: String,
    val mimeType: String,
    val label: String,
    val quality: Int,
    val scaledDown: Boolean,
  )

  private data class IcoResult(
    val bytes: ByteArray,
    val width: Int,
    val height: Int,
    val scaled: Boolean,
  )

  /**
   * Hardware-fast native ColorMatrix enhancement (0 KB added to APK).
   */
  private fun applyEnhancement(source: Bitmap, mode: String): Bitmap {
    val cm = ColorMatrix()
    when (mode) {
      "auto" -> {
        val sat = ColorMatrix().apply { setSaturation(1.12f) }
        val contrast = 1.12f
        val brightness = 6f
        val bc = ColorMatrix(
          floatArrayOf(
            contrast, 0f, 0f, 0f, brightness,
            0f, contrast, 0f, 0f, brightness,
            0f, 0f, contrast, 0f, brightness,
            0f, 0f, 0f, 1f, 0f,
          ),
        )
        cm.postConcat(sat)
        cm.postConcat(bc)
      }
      "clarity" -> {
        // High-contrast crisp document/signature boost: brightens paper, darkens ink.
        val contrast = 1.38f
        val brightness = 18f
        cm.set(
          floatArrayOf(
            contrast, 0f, 0f, 0f, brightness,
            0f, contrast, 0f, 0f, brightness,
            0f, 0f, contrast, 0f, brightness,
            0f, 0f, 0f, 1f, 0f,
          ),
        )
      }
      "bw" -> {
        cm.setSaturation(0f)
        val contrast = 1.32f
        val brightness = 10f
        cm.postConcat(
          ColorMatrix(
            floatArrayOf(
              contrast, 0f, 0f, 0f, brightness,
              0f, contrast, 0f, 0f, brightness,
              0f, 0f, contrast, 0f, brightness,
              0f, 0f, 0f, 1f, 0f,
            ),
          ),
        )
      }
      "vivid" -> {
        cm.setSaturation(1.28f)
        val contrast = 1.08f
        cm.postConcat(
          ColorMatrix(
            floatArrayOf(
              contrast, 0f, 0f, 0f, 2f,
              0f, contrast, 0f, 0f, 2f,
              0f, 0f, contrast, 0f, 2f,
              0f, 0f, 0f, 1f, 0f,
            ),
          ),
        )
      }
      else -> return source
    }

    val out = Bitmap.createBitmap(source.width, source.height, Bitmap.Config.ARGB_8888)
    val canvas = Canvas(out)
    val paint = Paint(Paint.ANTI_ALIAS_FLAG or Paint.FILTER_BITMAP_FLAG).apply {
      colorFilter = ColorMatrixColorFilter(cm)
    }
    canvas.drawBitmap(source, 0f, 0f, paint)
    return out
  }

  /**
   * Pure-Kotlin uncompressed 24-bit Windows BMP writer (0 KB added).
   */
  private fun encodeBmp24(bitmap: Bitmap): ByteArray {
    val w = bitmap.width
    val h = bitmap.height
    val rowBytes = ((w * 3) + 3) and 3.inv()
    val pixelDataSize = rowBytes * h
    val fileSize = 54 + pixelDataSize
    val buffer = ByteArray(fileSize)

    // BMP File Header (14 bytes)
    buffer[0] = 'B'.code.toByte()
    buffer[1] = 'M'.code.toByte()
    writeIntLE(buffer, 2, fileSize)
    writeIntLE(buffer, 10, 54)

    // DIB BITMAPINFOHEADER (40 bytes)
    writeIntLE(buffer, 14, 40)
    writeIntLE(buffer, 18, w)
    writeIntLE(buffer, 22, h) // positive = bottom-up
    writeShortLE(buffer, 26, 1) // planes
    writeShortLE(buffer, 28, 24) // bpp
    writeIntLE(buffer, 34, pixelDataSize)

    val rowPixels = IntArray(w)
    var offset = 54
    for (y in h - 1 downTo 0) {
      bitmap.getPixels(rowPixels, 0, w, 0, y, w, 1)
      var xOffset = offset
      for (x in 0 until w) {
        val px = rowPixels[x]
        buffer[xOffset++] = (px and 0xFF).toByte() // B
        buffer[xOffset++] = ((px ushr 8) and 0xFF).toByte() // G
        buffer[xOffset++] = ((px ushr 16) and 0xFF).toByte() // R
      }
      offset += rowBytes
    }
    return buffer
  }

  /**
   * Pure-Kotlin PNG-wrapped Windows .ICO writer (auto-capped to max 256x256 px).
   */
  private fun encodeIco(source: Bitmap): IcoResult {
    val maxSide = max(source.width, source.height)
    val scaled = maxSide > 256
    val iconBmp = if (scaled) {
      val s = 256f / maxSide.toFloat()
      Bitmap.createScaledBitmap(
        source,
        max(1, (source.width * s).roundToInt()),
        max(1, (source.height * s).roundToInt()),
        true,
      )
    } else {
      source
    }
    try {
      val bos = ByteArrayOutputStream(16384)
      iconBmp.compress(Bitmap.CompressFormat.PNG, 100, bos)
      val pngBytes = bos.toByteArray()
      val header = ByteArray(22)
      writeShortLE(header, 0, 0) // reserved
      writeShortLE(header, 2, 1) // type = ICO
      writeShortLE(header, 4, 1) // image count
      header[6] = if (iconBmp.width >= 256) 0 else iconBmp.width.toByte()
      header[7] = if (iconBmp.height >= 256) 0 else iconBmp.height.toByte()
      header[8] = 0 // color palette
      header[9] = 0 // reserved
      writeShortLE(header, 10, 1) // planes
      writeShortLE(header, 12, 32) // bpp
      writeIntLE(header, 14, pngBytes.size)
      writeIntLE(header, 18, 22) // image offset

      val out = ByteArray(22 + pngBytes.size)
      System.arraycopy(header, 0, out, 0, 22)
      System.arraycopy(pngBytes, 0, out, 22, pngBytes.size)
      return IcoResult(out, iconBmp.width, iconBmp.height, scaled)
    } finally {
      if (iconBmp !== source && !iconBmp.isRecycled) {
        iconBmp.recycle()
      }
    }
  }

  private fun writeShortLE(buf: ByteArray, offset: Int, value: Int) {
    buf[offset] = (value and 0xFF).toByte()
    buf[offset + 1] = ((value ushr 8) and 0xFF).toByte()
  }

  private fun writeIntLE(buf: ByteArray, offset: Int, value: Int) {
    buf[offset] = (value and 0xFF).toByte()
    buf[offset + 1] = ((value ushr 8) and 0xFF).toByte()
    buf[offset + 2] = ((value ushr 16) and 0xFF).toByte()
    buf[offset + 3] = ((value ushr 24) and 0xFF).toByte()
  }

  private fun parseUri(raw: String): Uri {
    return if (raw.startsWith("content://") || raw.startsWith("file://")) {
      Uri.parse(raw)
    } else {
      Uri.fromFile(File(raw))
    }
  }
}
