package com.mindkliq.toolkliq.native

import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.ColorMatrix
import android.graphics.ColorMatrixColorFilter
import android.graphics.DashPathEffect
import android.graphics.Matrix
import android.graphics.Paint
import android.graphics.RectF
import android.graphics.Typeface
import android.graphics.pdf.PdfDocument
import android.graphics.pdf.PdfRenderer
import android.media.ExifInterface
import android.net.Uri
import android.os.Build
import android.os.ParcelFileDescriptor
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import com.facebook.react.bridge.ReadableArray
import com.facebook.react.bridge.ReadableMap
import com.facebook.react.modules.core.DeviceEventManagerModule
import java.io.File
import java.io.FileInputStream
import java.io.FileOutputStream
import java.io.InputStream
import java.util.concurrent.Executors
import java.util.concurrent.atomic.AtomicBoolean
import kotlin.math.max
import kotlin.math.min
import kotlin.math.roundToInt

class PdfEngineModule(
  private val reactContext: ReactApplicationContext,
) : ReactContextBaseJavaModule(reactContext) {

  private val executor = Executors.newSingleThreadExecutor { runnable ->
    Thread(runnable, "ToolKliq-PdfEngine").apply { priority = Thread.NORM_PRIORITY }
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

  companion object {
    // Standard A4 dimensions in PostScript points (72 pt/in).
    private const val A4_WIDTH = 595
    private const val A4_HEIGHT = 842
    private const val MAX_BITMAP_EDGE = 1600
  }

  override fun getName(): String = "PdfEngineModule"

  override fun invalidate() {
    executor.shutdownNow()
    super.invalidate()
  }

  @ReactMethod
  fun getPdfPageCount(uriString: String, promise: Promise) {
    executor.execute {
      var tempFile: File? = null
      var pfd: ParcelFileDescriptor? = null
      var renderer: PdfRenderer? = null
      try {
        val pair = openPdfDescriptor(parseUri(uriString))
        pfd = pair.first
        tempFile = pair.second
        renderer = PdfRenderer(pfd)
        promise.resolve(renderer.pageCount)
      } catch (e: Exception) {
        promise.reject("PDF_META_ERROR", e.message ?: "Failed to read PDF page count", e)
      } finally {
        try { renderer?.close() } catch (_: Exception) {}
        try { pfd?.close() } catch (_: Exception) {}
        try { tempFile?.delete() } catch (_: Exception) {}
      }
    }
  }

  @ReactMethod
  fun renderPdfPreview(uriString: String, pageIndex: Int, promise: Promise) {
    executor.execute {
      var tempFile: File? = null
      var pfd: ParcelFileDescriptor? = null
      var renderer: PdfRenderer? = null
      var bitmap: Bitmap? = null
      try {
        val pair = openPdfDescriptor(parseUri(uriString))
        pfd = pair.first
        tempFile = pair.second
        renderer = PdfRenderer(pfd)
        if (renderer.pageCount == 0) {
          throw IllegalStateException("PDF has no pages")
        }
        val safeIndex = pageIndex.coerceIn(0, renderer.pageCount - 1)
        val page = renderer.openPage(safeIndex)
        val maxThumb = 420f
        val scale = min(maxThumb / page.width, maxThumb / page.height)
        val w = max(1, (page.width * scale).roundToInt())
        val h = max(1, (page.height * scale).roundToInt())
        bitmap = Bitmap.createBitmap(w, h, Bitmap.Config.ARGB_8888)
        val canvas = Canvas(bitmap)
        canvas.drawColor(Color.WHITE)
        page.render(bitmap, null, null, PdfRenderer.Page.RENDER_MODE_FOR_DISPLAY)
        page.close()

        val thumbsDir = File(reactContext.cacheDir, "toolkliq_thumbs").apply { mkdirs() }
        val thumbFile = File(thumbsDir, "pdf_thumb_${System.currentTimeMillis()}.jpg")
        FileOutputStream(thumbFile).use { fos ->
          bitmap.compress(Bitmap.CompressFormat.JPEG, 82, fos)
          fos.flush()
        }
        promise.resolve(Uri.fromFile(thumbFile).toString())
      } catch (e: Exception) {
        promise.reject("PDF_PREVIEW_ERROR", e.message ?: "Failed to render PDF preview", e)
      } finally {
        try { if (bitmap != null && !bitmap.isRecycled) bitmap.recycle() } catch (_: Exception) {}
        try { renderer?.close() } catch (_: Exception) {}
        try { pfd?.close() } catch (_: Exception) {}
        try { tempFile?.delete() } catch (_: Exception) {}
      }
    }
  }

  @ReactMethod
  fun imagesToPdf(uris: ReadableArray, options: ReadableMap?, promise: Promise) {
    executor.execute {
      val document = PdfDocument()
      try {
        if (uris.size() == 0) {
          throw IllegalArgumentException("Select at least one image")
        }
        var totalInputBytes = 0L
        val margin = 28f
        val paint = Paint(Paint.FILTER_BITMAP_FLAG or Paint.ANTI_ALIAS_FLAG)

        for (i in 0 until uris.size()) {
          val uriStr = uris.getString(i) ?: continue
          val uri = parseUri(uriStr)
          totalInputBytes += resolveByteLength(uri)

          val bitmap = decodeNormalizedBitmap(uri, MAX_BITMAP_EDGE)
            ?: throw IllegalStateException("Failed to decode image at index $i")

          try {
            val pageInfo = PdfDocument.PageInfo.Builder(A4_WIDTH, A4_HEIGHT, i + 1).create()
            val page = document.startPage(pageInfo)
            val canvas = page.canvas
            canvas.drawColor(Color.WHITE)

            val availW = A4_WIDTH - margin * 2f
            val availH = A4_HEIGHT - margin * 2f
            val scale = min(availW / bitmap.width, availH / bitmap.height)
            val drawW = bitmap.width * scale
            val drawH = bitmap.height * scale
            val left = (A4_WIDTH - drawW) / 2f
            val top = (A4_HEIGHT - drawH) / 2f

            canvas.drawBitmap(bitmap, null, RectF(left, top, left + drawW, top + drawH), paint)
            document.finishPage(page)
          } finally {
            if (!bitmap.isRecycled) bitmap.recycle()
          }
        }

        val fileName = options?.getString("outputFileName")?.takeIf { it.isNotBlank() }
          ?: "ToolKliq_Images_${System.currentTimeMillis()}.pdf"
        val outFile = writePdfDocument(document, fileName)
        promise.resolve(buildPdfResult(outFile, totalInputBytes, uris.size()))
      } catch (e: OutOfMemoryError) {
        promise.reject("PDF_OOM", "Out of memory while generating PDF", e)
      } catch (e: Exception) {
        promise.reject("PDF_CREATE_ERROR", e.message ?: "Failed to convert images to PDF", e)
      } finally {
        try { document.close() } catch (_: Exception) {}
      }
    }
  }

  @ReactMethod
  fun idCardToA4(frontUri: String, backUri: String, options: ReadableMap?, promise: Promise) {
    executor.execute {
      val document = PdfDocument()
      var frontBmp: Bitmap? = null
      var backBmp: Bitmap? = null
      try {
        val fUri = parseUri(frontUri)
        val bUri = parseUri(backUri)
        val totalInputBytes = resolveByteLength(fUri) + resolveByteLength(bUri)

        frontBmp = decodeNormalizedBitmap(fUri, MAX_BITMAP_EDGE)
          ?: throw IllegalStateException("Failed to read front ID image")
        backBmp = decodeNormalizedBitmap(bUri, MAX_BITMAP_EDGE)
          ?: throw IllegalStateException("Failed to read back ID image")

        val pageInfo = PdfDocument.PageInfo.Builder(A4_WIDTH, A4_HEIGHT, 1).create()
        val page = document.startPage(pageInfo)
        val canvas = page.canvas
        canvas.drawColor(Color.WHITE)

        // ID card frame sized cleanly for clear A4 printing (~1.586 CR80 aspect ratio).
        val cardW = 360f
        val cardH = 228f
        val left = (A4_WIDTH - cardW) / 2f
        val topFront = 118f
        val topBack = topFront + cardH + 110f

        val titlePaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
          color = Color.parseColor("#0F172A")
          textSize = 14f
          typeface = Typeface.create(Typeface.SANS_SERIF, Typeface.BOLD)
          textAlign = Paint.Align.CENTER
        }
        val labelPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
          color = Color.parseColor("#475569")
          textSize = 10f
          typeface = Typeface.create(Typeface.SANS_SERIF, Typeface.BOLD)
          textAlign = Paint.Align.CENTER
        }
        val borderPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
          color = Color.parseColor("#94A3B8")
          style = Paint.Style.STROKE
          strokeWidth = 1f
          pathEffect = DashPathEffect(floatArrayOf(6f, 4f), 0f)
        }
        val imgPaint = Paint(Paint.FILTER_BITMAP_FLAG or Paint.ANTI_ALIAS_FLAG)

        val sheetTitle = options?.getString("title")?.takeIf { it.isNotBlank() }
          ?: "ID CARD — A4 PRINT SHEET"
        canvas.drawText(sheetTitle, A4_WIDTH / 2f, 64f, titlePaint)

        // Front side
        canvas.drawText("FRONT SIDE", A4_WIDTH / 2f, topFront - 14f, labelPaint)
        drawFittedCard(canvas, frontBmp, RectF(left, topFront, left + cardW, topFront + cardH), imgPaint, borderPaint)

        // Center fold / cut line
        val midY = topFront + cardH + 55f
        val cutPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
          color = Color.parseColor("#CBD5E1")
          strokeWidth = 0.8f
          pathEffect = DashPathEffect(floatArrayOf(8f, 6f), 0f)
        }
        canvas.drawLine(64f, midY, A4_WIDTH - 64f, midY, cutPaint)

        // Back side
        canvas.drawText("BACK SIDE", A4_WIDTH / 2f, topBack - 14f, labelPaint)
        drawFittedCard(canvas, backBmp, RectF(left, topBack, left + cardW, topBack + cardH), imgPaint, borderPaint)

        val footerPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
          color = Color.parseColor("#94A3B8")
          textSize = 9f
          textAlign = Paint.Align.CENTER
        }
        canvas.drawText("Generated 100% offline with ToolKliq", A4_WIDTH / 2f, A4_HEIGHT - 32f, footerPaint)

        document.finishPage(page)

        val fileName = options?.getString("outputFileName")?.takeIf { it.isNotBlank() }
          ?: "ToolKliq_IDCard_A4_${System.currentTimeMillis()}.pdf"
        val outFile = writePdfDocument(document, fileName)
        promise.resolve(buildPdfResult(outFile, totalInputBytes, 1))
      } catch (e: OutOfMemoryError) {
        promise.reject("ID_PDF_OOM", "Out of memory while generating ID sheet", e)
      } catch (e: Exception) {
        promise.reject("ID_PDF_ERROR", e.message ?: "Failed to create ID card A4 sheet", e)
      } finally {
        try { if (frontBmp != null && !frontBmp.isRecycled) frontBmp.recycle() } catch (_: Exception) {}
        try { if (backBmp != null && !backBmp.isRecycled) backBmp.recycle() } catch (_: Exception) {}
        try { document.close() } catch (_: Exception) {}
      }
    }
  }

  @ReactMethod
  fun mergePdfs(uris: ReadableArray, options: ReadableMap?, promise: Promise) {
    executor.execute {
      val document = PdfDocument()
      try {
        if (uris.size() < 2) {
          throw IllegalArgumentException("Select at least 2 PDF files to merge")
        }
        var totalInputBytes = 0L
        var outputPageNum = 0

        for (i in 0 until uris.size()) {
          val uriStr = uris.getString(i) ?: continue
          val uri = parseUri(uriStr)
          totalInputBytes += resolveByteLength(uri)

          var tempFile: File? = null
          var pfd: ParcelFileDescriptor? = null
          var renderer: PdfRenderer? = null
          try {
            val pair = openPdfDescriptor(uri)
            pfd = pair.first
            tempFile = pair.second
            renderer = PdfRenderer(pfd)

            for (p in 0 until renderer.pageCount) {
              val srcPage = renderer.openPage(p)
              val scale = computeRenderScale(srcPage.width, srcPage.height)
              val bmpW = max(1, (srcPage.width * scale).roundToInt())
              val bmpH = max(1, (srcPage.height * scale).roundToInt())
              val bmp = Bitmap.createBitmap(bmpW, bmpH, Bitmap.Config.ARGB_8888)
              try {
                Canvas(bmp).drawColor(Color.WHITE)
                srcPage.render(bmp, null, null, PdfRenderer.Page.RENDER_MODE_FOR_PRINT)
                srcPage.close()

                outputPageNum += 1
                val pageInfo = PdfDocument.PageInfo.Builder(
                  max(1, srcPage.width),
                  max(1, srcPage.height),
                  outputPageNum,
                ).create()
                val dstPage = document.startPage(pageInfo)
                val paint = Paint(Paint.FILTER_BITMAP_FLAG or Paint.ANTI_ALIAS_FLAG)
                dstPage.canvas.drawBitmap(
                  bmp,
                  null,
                  RectF(0f, 0f, pageInfo.pageWidth.toFloat(), pageInfo.pageHeight.toFloat()),
                  paint,
                )
                document.finishPage(dstPage)
              } finally {
                if (!bmp.isRecycled) bmp.recycle()
              }
            }
          } finally {
            try { renderer?.close() } catch (_: Exception) {}
            try { pfd?.close() } catch (_: Exception) {}
            try { tempFile?.delete() } catch (_: Exception) {}
          }
        }

        if (outputPageNum == 0) {
          throw IllegalStateException("No readable PDF pages found")
        }

        val fileName = options?.getString("outputFileName")?.takeIf { it.isNotBlank() }
          ?: "ToolKliq_Merged_${System.currentTimeMillis()}.pdf"
        val outFile = writePdfDocument(document, fileName)
        promise.resolve(buildPdfResult(outFile, totalInputBytes, outputPageNum))
      } catch (e: OutOfMemoryError) {
        promise.reject("PDF_MERGE_OOM", "Out of memory while merging PDFs", e)
      } catch (e: Exception) {
        promise.reject("PDF_MERGE_ERROR", e.message ?: "Failed to merge PDFs", e)
      } finally {
        try { document.close() } catch (_: Exception) {}
      }
    }
  }

  @ReactMethod
  fun splitPdf(
    uriString: String,
    pageIndices: ReadableArray,
    options: ReadableMap?,
    promise: Promise,
  ) {
    executor.execute {
      val document = PdfDocument()
      var tempFile: File? = null
      var pfd: ParcelFileDescriptor? = null
      var renderer: PdfRenderer? = null
      try {
        val uri = parseUri(uriString)
        val totalInputBytes = resolveByteLength(uri)
        val pair = openPdfDescriptor(uri)
        pfd = pair.first
        tempFile = pair.second
        renderer = PdfRenderer(pfd)

        if (renderer.pageCount == 0) {
          throw IllegalStateException("Input PDF has no pages")
        }

        var writtenCount = 0
        for (i in 0 until pageIndices.size()) {
          val pageIndex = pageIndices.getInt(i)
          if (pageIndex < 0 || pageIndex >= renderer.pageCount) continue

          val srcPage = renderer.openPage(pageIndex)
          val scale = computeRenderScale(srcPage.width, srcPage.height)
          val bmpW = max(1, (srcPage.width * scale).roundToInt())
          val bmpH = max(1, (srcPage.height * scale).roundToInt())
          val bmp = Bitmap.createBitmap(bmpW, bmpH, Bitmap.Config.ARGB_8888)
          try {
            Canvas(bmp).drawColor(Color.WHITE)
            srcPage.render(bmp, null, null, PdfRenderer.Page.RENDER_MODE_FOR_PRINT)
            srcPage.close()

            writtenCount += 1
            val pageInfo = PdfDocument.PageInfo.Builder(
              max(1, srcPage.width),
              max(1, srcPage.height),
              writtenCount,
            ).create()
            val dstPage = document.startPage(pageInfo)
            val paint = Paint(Paint.FILTER_BITMAP_FLAG or Paint.ANTI_ALIAS_FLAG)
            dstPage.canvas.drawBitmap(
              bmp,
              null,
              RectF(0f, 0f, pageInfo.pageWidth.toFloat(), pageInfo.pageHeight.toFloat()),
              paint,
            )
            document.finishPage(dstPage)
          } finally {
            if (!bmp.isRecycled) bmp.recycle()
          }
        }

        if (writtenCount == 0) {
          throw IllegalArgumentException("No valid page numbers selected")
        }

        val fileName = options?.getString("outputFileName")?.takeIf { it.isNotBlank() }
          ?: "ToolKliq_Split_${System.currentTimeMillis()}.pdf"
        val outFile = writePdfDocument(document, fileName)
        promise.resolve(buildPdfResult(outFile, totalInputBytes, writtenCount))
      } catch (e: OutOfMemoryError) {
        promise.reject("PDF_SPLIT_OOM", "Out of memory while splitting PDF", e)
      } catch (e: Exception) {
        promise.reject("PDF_SPLIT_ERROR", e.message ?: "Failed to split PDF", e)
      } finally {
        try { renderer?.close() } catch (_: Exception) {}
        try { pfd?.close() } catch (_: Exception) {}
        try { tempFile?.delete() } catch (_: Exception) {}
        try { document.close() } catch (_: Exception) {}
      }
    }
  }

  @ReactMethod
  fun compressPdf(uriString: String, options: ReadableMap?, promise: Promise) {
    cancelRequested.set(false)
    executor.execute {
      var tempFile: File? = null
      var pfd: ParcelFileDescriptor? = null
      var renderer: PdfRenderer? = null
      try {
        val uri = parseUri(uriString)
        val totalInputBytes = resolveByteLength(uri)
        val targetBytes = if (options != null && options.hasKey("targetBytes") && !options.isNull("targetBytes")) {
          options.getDouble("targetBytes").toLong()
        } else 0L
        val level = (options?.getString("level") ?: "balanced").lowercase()
        val (presetQuality, presetMaxEdge) = when (level) {
          "high" -> Pair(46, 980)
          "low" -> Pair(84, 1550)
          else -> Pair(66, 1280)
        }

        val pair = openPdfDescriptor(uri)
        pfd = pair.first
        tempFile = pair.second
        renderer = PdfRenderer(pfd)
        val pageCount = renderer.pageCount
        if (pageCount == 0) {
          throw IllegalStateException("Input PDF has no pages")
        }

        val workDir = File(reactContext.cacheDir, "toolkliq_work").apply { mkdirs() }
        val fileName = options?.getString("outputFileName")?.takeIf { it.isNotBlank() }
          ?: "ToolKliq_Reduced_PDF_${System.currentTimeMillis()}.pdf"
        val outFile = File(workDir, fileName)

        // Custom target KB/MB mode: already fits — copy original untouched.
        if (targetBytes > 0L && totalInputBytes in 1L..targetBytes) {
          openStream(uri)?.use { input ->
            FileOutputStream(outFile).use { output -> input.copyTo(output) }
          }
          val map = buildPdfResult(outFile, totalInputBytes, pageCount)
          map.putBoolean("targetMet", true)
          promise.resolve(map)
          return@execute
        }

        val paint = Paint(Paint.FILTER_BITMAP_FLAG or Paint.ANTI_ALIAS_FLAG)
        val grayMatrix = ColorMatrix().apply { setSaturation(0f) }
        val grayPaint = Paint(Paint.FILTER_BITMAP_FLAG or Paint.ANTI_ALIAS_FLAG).apply {
          colorFilter = ColorMatrixColorFilter(grayMatrix)
        }
        val reusableBos = java.io.ByteArrayOutputStream(65536)

        fun renderCandidate(maxEdge: Int, jpegQuality: Int, dest: File, grayscale: Boolean = false) {
          val doc = PdfDocument()
          try {
            for (p in 0 until pageCount) {
              if (cancelRequested.get()) {
                throw InterruptedException("JOB_CANCELLED")
              }
              val srcPage = renderer.openPage(p)
              val pageW = max(1, srcPage.width)
              val pageH = max(1, srcPage.height)
              val scale = min(2.0f, maxEdge.toFloat() / max(pageW, pageH).toFloat())
              val bmpW = max(1, (pageW * scale).roundToInt())
              val bmpH = max(1, (pageH * scale).roundToInt())
              var rawBmp: Bitmap? = null
              var grayBmp: Bitmap? = null
              var recompressed: Bitmap? = null
              try {
                rawBmp = Bitmap.createBitmap(bmpW, bmpH, Bitmap.Config.ARGB_8888)
                Canvas(rawBmp).drawColor(Color.WHITE)
                srcPage.render(rawBmp, null, null, PdfRenderer.Page.RENDER_MODE_FOR_PRINT)
                srcPage.close()

                val bitmapToCompress = if (grayscale) {
                  grayBmp = Bitmap.createBitmap(bmpW, bmpH, Bitmap.Config.ARGB_8888)
                  Canvas(grayBmp).drawBitmap(rawBmp, 0f, 0f, grayPaint)
                  rawBmp.recycle()
                  rawBmp = null
                  grayBmp
                } else {
                  rawBmp
                }

                reusableBos.reset()
                bitmapToCompress.compress(Bitmap.CompressFormat.JPEG, jpegQuality, reusableBos)
                val jpegBytes = reusableBos.toByteArray()
                bitmapToCompress.recycle()
                rawBmp = null
                grayBmp = null

                recompressed = BitmapFactory.decodeByteArray(jpegBytes, 0, jpegBytes.size)
                val pageInfo = PdfDocument.PageInfo.Builder(pageW, pageH, p + 1).create()
                val dstPage = doc.startPage(pageInfo)
                if (recompressed != null) {
                  dstPage.canvas.drawBitmap(
                    recompressed,
                    null,
                    RectF(0f, 0f, pageW.toFloat(), pageH.toFloat()),
                    paint,
                  )
                }
                doc.finishPage(dstPage)
              } finally {
                try { if (recompressed != null && !recompressed.isRecycled) recompressed.recycle() } catch (_: Exception) {}
                try { if (grayBmp != null && !grayBmp.isRecycled) grayBmp.recycle() } catch (_: Exception) {}
                try { if (rawBmp != null && !rawBmp.isRecycled) rawBmp.recycle() } catch (_: Exception) {}
              }
            }
            FileOutputStream(dest).use { fos ->
              doc.writeTo(fos)
              fos.flush()
            }
          } finally {
            try { doc.close() } catch (_: Exception) {}
          }
        }

        if (targetBytes <= 0L) {
          emitProgress("compress_pdf", 1, 1)
          renderCandidate(presetMaxEdge, presetQuality, outFile)
          // Accuracy guard: never return a larger file if the original PDF was already tightly optimized.
          if (totalInputBytes > 0L && outFile.length() > totalInputBytes) {
            openStream(uri)?.use { input ->
              FileOutputStream(outFile).use { output -> input.copyTo(output) }
            }
          }
          promise.resolve(buildPdfResult(outFile, totalInputBytes, pageCount))
          return@execute
        }

        // Ordered from sharpest (largest) to most compact (smallest), including grayscale tiers for ultra-small targets (e.g. 5–30 KB).
        data class PdfTier(val maxEdge: Int, val quality: Int, val grayscale: Boolean = false)
        val fullLadder = listOf(
          PdfTier(2200, 90),
          PdfTier(1850, 84),
          PdfTier(1550, 78),
          PdfTier(1400, 68),
          PdfTier(1240, 56),
          PdfTier(1080, 46),
          PdfTier(920, 36),
          PdfTier(780, 28),
          PdfTier(660, 20),
          PdfTier(540, 15),
          PdfTier(440, 13),
          PdfTier(360, 11),
          PdfTier(480, 14, grayscale = true),
          PdfTier(360, 11, grayscale = true),
          PdfTier(280, 9, grayscale = true),
          PdfTier(220, 7, grayscale = true),
          PdfTier(160, 6, grayscale = true),
          PdfTier(120, 5, grayscale = true),
        )

        val attemptFile = File(workDir, "cmp_try_${System.currentTimeMillis()}.pdf")
        val bestFitFile = File(workDir, "cmp_fit_${System.currentTimeMillis()}.pdf")
        val smallestFile = File(workDir, "cmp_min_${System.currentTimeMillis()}.pdf")
        var bestFitIdx = Int.MAX_VALUE
        var smallestSize = Long.MAX_VALUE
        var targetMet = false

        // Binary search selects the highest-quality tier that still fits <= targetBytes.
        var lo = 0
        var hi = fullLadder.lastIndex
        var step = 0
        val estimatedSteps = 6

        try {
          while (lo <= hi) {
            step += 1
            val mid = (lo + hi) ushr 1
            val tier = fullLadder[mid]
            emitProgress("compress_pdf", min(step, estimatedSteps), estimatedSteps)
            renderCandidate(tier.maxEdge, tier.quality, attemptFile, tier.grayscale)
            val len = attemptFile.length()

            if (len < smallestSize) {
              smallestSize = len
              attemptFile.copyTo(smallestFile, overwrite = true)
            }

            if (len <= targetBytes) {
              targetMet = true
              if (mid < bestFitIdx) {
                bestFitIdx = mid
                attemptFile.copyTo(bestFitFile, overwrite = true)
              }
              // Try a sharper (smaller index) tier that still fits under the limit.
              hi = mid - 1
            } else {
              // Too large — move to a smaller (higher index) tier.
              lo = mid + 1
            }
          }

          if (targetMet && bestFitFile.exists()) {
            bestFitFile.copyTo(outFile, overwrite = true)
          } else if (smallestFile.exists()) {
            smallestFile.copyTo(outFile, overwrite = true)
          }
        } finally {
          try { attemptFile.delete() } catch (_: Exception) {}
          try { bestFitFile.delete() } catch (_: Exception) {}
          try { smallestFile.delete() } catch (_: Exception) {}
        }

        // If even smallest candidate ended up bigger than original, keep original untouched.
        if (totalInputBytes > 0L && outFile.length() > totalInputBytes) {
          openStream(uri)?.use { input ->
            FileOutputStream(outFile).use { output -> input.copyTo(output) }
          }
          targetMet = outFile.length() <= targetBytes
        }

        val result = buildPdfResult(outFile, totalInputBytes, pageCount)
        result.putBoolean("targetMet", targetMet)
        promise.resolve(result)
      } catch (e: InterruptedException) {
        promise.reject("JOB_CANCELLED", "PDF compression cancelled")
      } catch (e: OutOfMemoryError) {
        promise.reject("PDF_COMPRESS_OOM", "Out of memory while compressing PDF", e)
      } catch (e: Exception) {
        promise.reject("PDF_COMPRESS_ERROR", e.message ?: "Failed to compress PDF", e)
      } finally {
        try { renderer?.close() } catch (_: Exception) {}
        try { pfd?.close() } catch (_: Exception) {}
        try { tempFile?.delete() } catch (_: Exception) {}
      }
    }
  }

  @ReactMethod
  fun renderPdfThumbnails(uriString: String, maxCount: Int, promise: Promise) {
    executor.execute {
      var tempFile: File? = null
      var pfd: ParcelFileDescriptor? = null
      var renderer: PdfRenderer? = null
      try {
        val pair = openPdfDescriptor(parseUri(uriString))
        pfd = pair.first
        tempFile = pair.second
        renderer = PdfRenderer(pfd)
        val total = renderer.pageCount
        val limit = if (maxCount > 0) min(total, maxCount) else min(total, 24)
        val thumbsDir = File(reactContext.cacheDir, "toolkliq_thumbs").apply { mkdirs() }
        val stamp = System.currentTimeMillis()
        val arr = Arguments.createArray()

        for (i in 0 until limit) {
          val page = renderer.openPage(i)
          val maxThumb = 180f
          val scale = min(maxThumb / max(1, page.width), maxThumb / max(1, page.height))
          val w = max(1, (page.width * scale).roundToInt())
          val h = max(1, (page.height * scale).roundToInt())
          val bmp = Bitmap.createBitmap(w, h, Bitmap.Config.ARGB_8888)
          try {
            Canvas(bmp).drawColor(Color.WHITE)
            page.render(bmp, null, null, PdfRenderer.Page.RENDER_MODE_FOR_DISPLAY)
            page.close()

            val f = File(thumbsDir, "pt_${stamp}_$i.jpg")
            FileOutputStream(f).use { fos ->
              bmp.compress(Bitmap.CompressFormat.JPEG, 72, fos)
              fos.flush()
            }
            arr.pushMap(
              Arguments.createMap().apply {
                putInt("pageIndex", i)
                putInt("pageNumber", i + 1)
                putString("uri", Uri.fromFile(f).toString())
              },
            )
          } finally {
            if (!bmp.isRecycled) bmp.recycle()
          }
        }
        promise.resolve(
          Arguments.createMap().apply {
            putInt("totalPages", total)
            putArray("thumbnails", arr)
          },
        )
      } catch (e: Exception) {
        promise.reject("PDF_THUMBS_ERROR", e.message ?: "Failed to render thumbnails", e)
      } finally {
        try { renderer?.close() } catch (_: Exception) {}
        try { pfd?.close() } catch (_: Exception) {}
        try { tempFile?.delete() } catch (_: Exception) {}
      }
    }
  }

  @ReactMethod
  fun pdfToImages(uriString: String, options: ReadableMap?, promise: Promise) {
    cancelRequested.set(false)
    executor.execute {
      var tempFile: File? = null
      var pfd: ParcelFileDescriptor? = null
      var renderer: PdfRenderer? = null
      try {
        val uri = parseUri(uriString)
        val totalInputBytes = resolveByteLength(uri)
        val formatStr = (options?.getString("format") ?: "JPEG").uppercase()
        val quality = if (options != null && options.hasKey("quality")) {
          options.getInt("quality").coerceIn(40, 100)
        } else 90
        val dpi = if (options != null && options.hasKey("dpi")) {
          options.getInt("dpi").coerceIn(72, 300)
        } else 150
        val grayscale = options?.hasKey("grayscale") == true && options.getBoolean("grayscale")
        val prefix = options?.getString("filePrefix")?.trim()?.takeIf { it.isNotEmpty() } ?: "ToolKliq"

        val (compressFmt, ext, mime, label) = when (formatStr) {
          "PNG" -> Quad(Bitmap.CompressFormat.PNG, "png", "image/png", "PNG")
          "WEBP" -> {
            val webpFmt = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
              Bitmap.CompressFormat.WEBP_LOSSY
            } else {
              @Suppress("DEPRECATION")
              Bitmap.CompressFormat.WEBP
            }
            Quad(webpFmt, "webp", "image/webp", "WEBP")
          }
          else -> Quad(Bitmap.CompressFormat.JPEG, "jpg", "image/jpeg", "JPEG")
        }

        val pair = openPdfDescriptor(uri)
        pfd = pair.first
        tempFile = pair.second
        renderer = PdfRenderer(pfd)
        if (renderer.pageCount == 0) {
          throw IllegalStateException("Input PDF has no pages")
        }

        val targetIndices = ArrayList<Int>()
        if (options != null && options.hasKey("pageIndices") && !options.isNull("pageIndices")) {
          val arr = options.getArray("pageIndices")
          if (arr != null && arr.size() > 0) {
            for (i in 0 until arr.size()) {
              val idx = arr.getInt(i)
              if (idx in 0 until renderer.pageCount) targetIndices.add(idx)
            }
          }
        }
        if (targetIndices.isEmpty()) {
          for (i in 0 until renderer.pageCount) targetIndices.add(i)
        }

        val workDir = File(reactContext.cacheDir, "toolkliq_work").apply { mkdirs() }
        val stamp = System.currentTimeMillis()
        val outputPaths = Arguments.createArray()
        val outputUris = Arguments.createArray()
        val fileNames = Arguments.createArray()
        var firstFile: File? = null
        var firstW = 0
        var firstH = 0
        var totalOutputBytes = 0L

        val grayPaint = if (grayscale) {
          Paint().apply {
            colorFilter = ColorMatrixColorFilter(ColorMatrix().apply { setSaturation(0f) })
          }
        } else null

        val maxEdge = 2000f
        val requestedScale = dpi / 72f

        for ((stepIdx, pageIdx) in targetIndices.withIndex()) {
          if (cancelRequested.get()) {
            promise.reject("JOB_CANCELLED", "Conversion cancelled")
            return@execute
          }
          emitProgress("pdf_to_images", stepIdx + 1, targetIndices.size)

          val page = renderer.openPage(pageIdx)
          val maxSide = max(page.width, page.height).toFloat()
          val scale = if (maxSide * requestedScale > maxEdge) maxEdge / maxSide else requestedScale
          val bmpW = max(1, (page.width * scale).roundToInt())
          val bmpH = max(1, (page.height * scale).roundToInt())
          var bmp = Bitmap.createBitmap(bmpW, bmpH, Bitmap.Config.ARGB_8888)
          try {
            Canvas(bmp).drawColor(Color.WHITE)
            page.render(bmp, null, null, PdfRenderer.Page.RENDER_MODE_FOR_DISPLAY)
            page.close()

            if (grayPaint != null) {
              val grayBmp = Bitmap.createBitmap(bmpW, bmpH, Bitmap.Config.ARGB_8888)
              Canvas(grayBmp).drawBitmap(bmp, 0f, 0f, grayPaint)
              bmp.recycle()
              bmp = grayBmp
            }

            val outFile = File(workDir, "${prefix}_P${pageIdx + 1}_$stamp.$ext")
            FileOutputStream(outFile).use { fos ->
              bmp.compress(compressFmt, if (label == "PNG") 100 else quality, fos)
              fos.flush()
            }
            outputPaths.pushString(outFile.absolutePath)
            outputUris.pushString(Uri.fromFile(outFile).toString())
            fileNames.pushString(outFile.name)
            totalOutputBytes += outFile.length()
            if (firstFile == null) {
              firstFile = outFile
              firstW = bmpW
              firstH = bmpH
            }
          } finally {
            if (!bmp.isRecycled) bmp.recycle()
          }
        }

        val first = firstFile ?: throw IllegalStateException("No pages rendered")
        promise.resolve(
          Arguments.createMap().apply {
            putArray("outputPaths", outputPaths)
            putArray("outputUris", outputUris)
            putArray("fileNames", fileNames)
            putString("firstOutputPath", first.absolutePath)
            putString("firstOutputUri", Uri.fromFile(first).toString())
            putString("firstFileName", first.name)
            putString("mimeType", mime)
            putDouble("originalBytes", totalInputBytes.toDouble())
            putDouble("totalOutputBytes", totalOutputBytes.toDouble())
            putInt("pageCount", targetIndices.size)
            putInt("width", firstW)
            putInt("height", firstH)
            putString("format", label)
          },
        )
      } catch (e: OutOfMemoryError) {
        promise.reject("PDF_TO_IMG_OOM", "Out of memory while converting PDF to images", e)
      } catch (e: Exception) {
        promise.reject("PDF_TO_IMG_ERROR", e.message ?: "Failed to convert PDF to images", e)
      } finally {
        try { renderer?.close() } catch (_: Exception) {}
        try { pfd?.close() } catch (_: Exception) {}
        try { tempFile?.delete() } catch (_: Exception) {}
      }
    }
  }

  private data class Quad(
    val format: Bitmap.CompressFormat,
    val ext: String,
    val mime: String,
    val label: String,
  )

  @ReactMethod
  fun watermarkPdf(uriString: String, options: ReadableMap?, promise: Promise) {
    executor.execute {
      val document = PdfDocument()
      var tempFile: File? = null
      var pfd: ParcelFileDescriptor? = null
      var renderer: PdfRenderer? = null
      try {
        val uri = parseUri(uriString)
        val totalInputBytes = resolveByteLength(uri)
        val text = options?.getString("text")?.trim()?.takeIf { it.isNotEmpty() } ?: "CONFIDENTIAL"
        val opacityPct = if (options != null && options.hasKey("opacity")) {
          options.getDouble("opacity").coerceIn(0.08, 0.7)
        } else 0.25
        val position = (options?.getString("position") ?: "diagonal").lowercase()

        val pair = openPdfDescriptor(uri)
        pfd = pair.first
        tempFile = pair.second
        renderer = PdfRenderer(pfd)
        if (renderer.pageCount == 0) {
          throw IllegalStateException("Input PDF has no pages")
        }

        val imgPaint = Paint(Paint.FILTER_BITMAP_FLAG or Paint.ANTI_ALIAS_FLAG)
        for (p in 0 until renderer.pageCount) {
          val srcPage = renderer.openPage(p)
          val pageW = max(1, srcPage.width)
          val pageH = max(1, srcPage.height)
          val scale = computeRenderScale(pageW, pageH)
          val bmp = Bitmap.createBitmap(
            max(1, (pageW * scale).roundToInt()),
            max(1, (pageH * scale).roundToInt()),
            Bitmap.Config.ARGB_8888,
          )
          try {
            Canvas(bmp).drawColor(Color.WHITE)
            srcPage.render(bmp, null, null, PdfRenderer.Page.RENDER_MODE_FOR_PRINT)
            srcPage.close()

            val pageInfo = PdfDocument.PageInfo.Builder(pageW, pageH, p + 1).create()
            val dstPage = document.startPage(pageInfo)
            val canvas = dstPage.canvas
            canvas.drawBitmap(bmp, null, RectF(0f, 0f, pageW.toFloat(), pageH.toFloat()), imgPaint)

            val wmPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
              color = Color.parseColor("#334155")
              alpha = (opacityPct * 255).roundToInt().coerceIn(20, 180)
              textAlign = Paint.Align.CENTER
              typeface = Typeface.create(Typeface.SANS_SERIF, Typeface.BOLD)
              textSize = max(18f, min(pageW, pageH) * (if (position == "bottom") 0.042f else 0.09f))
            }

            // Shrink watermark text if longer than available page width.
            val maxW = if (position == "diagonal") pageW * 0.92f else pageW * 0.84f
            while (wmPaint.textSize > 12f && wmPaint.measureText(text) > maxW) {
              wmPaint.textSize -= 2f
            }

            canvas.save()
            when (position) {
              "center" -> canvas.drawText(text, pageW / 2f, pageH / 2f, wmPaint)
              "bottom" -> canvas.drawText(text, pageW / 2f, pageH - 28f, wmPaint)
              else -> {
                canvas.rotate(-36f, pageW / 2f, pageH / 2f)
                canvas.drawText(text, pageW / 2f, pageH / 2f, wmPaint)
              }
            }
            canvas.restore()
            document.finishPage(dstPage)
          } finally {
            if (!bmp.isRecycled) bmp.recycle()
          }
        }

        val fileName = options?.getString("outputFileName")?.takeIf { it.isNotBlank() }
          ?: "ToolKliq_Watermarked_${System.currentTimeMillis()}.pdf"
        val outFile = writePdfDocument(document, fileName)
        promise.resolve(buildPdfResult(outFile, totalInputBytes, renderer.pageCount))
      } catch (e: Exception) {
        promise.reject("PDF_WATERMARK_ERROR", e.message ?: "Failed to watermark PDF", e)
      } finally {
        try { renderer?.close() } catch (_: Exception) {}
        try { pfd?.close() } catch (_: Exception) {}
        try { tempFile?.delete() } catch (_: Exception) {}
        try { document.close() } catch (_: Exception) {}
      }
    }
  }

  @ReactMethod
  fun rotatePdf(uriString: String, degrees: Int, options: ReadableMap?, promise: Promise) {
    executor.execute {
      val document = PdfDocument()
      var tempFile: File? = null
      var pfd: ParcelFileDescriptor? = null
      var renderer: PdfRenderer? = null
      try {
        val uri = parseUri(uriString)
        val totalInputBytes = resolveByteLength(uri)
        val normalizedDeg = ((degrees % 360) + 360) % 360
        val swapSides = normalizedDeg == 90 || normalizedDeg == 270

        val pair = openPdfDescriptor(uri)
        pfd = pair.first
        tempFile = pair.second
        renderer = PdfRenderer(pfd)
        if (renderer.pageCount == 0) {
          throw IllegalStateException("Input PDF has no pages")
        }

        val paint = Paint(Paint.FILTER_BITMAP_FLAG or Paint.ANTI_ALIAS_FLAG)
        for (p in 0 until renderer.pageCount) {
          val srcPage = renderer.openPage(p)
          val srcW = max(1, srcPage.width)
          val srcH = max(1, srcPage.height)
          val scale = computeRenderScale(srcW, srcH)
          val bmp = Bitmap.createBitmap(
            max(1, (srcW * scale).roundToInt()),
            max(1, (srcH * scale).roundToInt()),
            Bitmap.Config.ARGB_8888,
          )
          try {
            Canvas(bmp).drawColor(Color.WHITE)
            srcPage.render(bmp, null, null, PdfRenderer.Page.RENDER_MODE_FOR_PRINT)
            srcPage.close()

            val dstW = if (swapSides) srcH else srcW
            val dstH = if (swapSides) srcW else srcH
            val pageInfo = PdfDocument.PageInfo.Builder(dstW, dstH, p + 1).create()
            val dstPage = document.startPage(pageInfo)
            val canvas = dstPage.canvas
            canvas.save()
            canvas.translate(dstW / 2f, dstH / 2f)
            canvas.rotate(normalizedDeg.toFloat())
            canvas.drawBitmap(
              bmp,
              null,
              RectF(-srcW / 2f, -srcH / 2f, srcW / 2f, srcH / 2f),
              paint,
            )
            canvas.restore()
            document.finishPage(dstPage)
          } finally {
            if (!bmp.isRecycled) bmp.recycle()
          }
        }

        val fileName = options?.getString("outputFileName")?.takeIf { it.isNotBlank() }
          ?: "ToolKliq_Rotated_${System.currentTimeMillis()}.pdf"
        val outFile = writePdfDocument(document, fileName)
        promise.resolve(buildPdfResult(outFile, totalInputBytes, renderer.pageCount))
      } catch (e: Exception) {
        promise.reject("PDF_ROTATE_ERROR", e.message ?: "Failed to rotate PDF", e)
      } finally {
        try { renderer?.close() } catch (_: Exception) {}
        try { pfd?.close() } catch (_: Exception) {}
        try { tempFile?.delete() } catch (_: Exception) {}
        try { document.close() } catch (_: Exception) {}
      }
    }
  }

  @ReactMethod
  fun addPageNumbers(uriString: String, options: ReadableMap?, promise: Promise) {
    executor.execute {
      val document = PdfDocument()
      var tempFile: File? = null
      var pfd: ParcelFileDescriptor? = null
      var renderer: PdfRenderer? = null
      try {
        val uri = parseUri(uriString)
        val totalInputBytes = resolveByteLength(uri)
        val position = (options?.getString("position") ?: "bottom_center").lowercase()
        val format = (options?.getString("format") ?: "x_of_y").lowercase()
        val startFrom = if (options != null && options.hasKey("startFrom")) {
          max(1, options.getInt("startFrom"))
        } else 1

        val pair = openPdfDescriptor(uri)
        pfd = pair.first
        tempFile = pair.second
        renderer = PdfRenderer(pfd)
        val totalPages = renderer.pageCount
        if (totalPages == 0) {
          throw IllegalStateException("Input PDF has no pages")
        }

        val paint = Paint(Paint.FILTER_BITMAP_FLAG or Paint.ANTI_ALIAS_FLAG)
        for (p in 0 until totalPages) {
          val srcPage = renderer.openPage(p)
          val pageW = max(1, srcPage.width)
          val pageH = max(1, srcPage.height)
          val scale = computeRenderScale(pageW, pageH)
          val bmp = Bitmap.createBitmap(
            max(1, (pageW * scale).roundToInt()),
            max(1, (pageH * scale).roundToInt()),
            Bitmap.Config.ARGB_8888,
          )
          try {
            Canvas(bmp).drawColor(Color.WHITE)
            srcPage.render(bmp, null, null, PdfRenderer.Page.RENDER_MODE_FOR_PRINT)
            srcPage.close()

            val pageInfo = PdfDocument.PageInfo.Builder(pageW, pageH, p + 1).create()
            val dstPage = document.startPage(pageInfo)
            val canvas = dstPage.canvas
            canvas.drawBitmap(bmp, null, RectF(0f, 0f, pageW.toFloat(), pageH.toFloat()), paint)

            val num = p + startFrom
            val lastNum = totalPages + startFrom - 1
            val label = if (format == "number") "$num" else "$num / $lastNum"

            val numPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
              color = Color.parseColor("#0F172A")
              textSize = max(10f, min(pageW, pageH) * 0.022f)
              typeface = Typeface.create(Typeface.SANS_SERIF, Typeface.BOLD)
            }
            val y = if (position.startsWith("top")) 24f else pageH - 16f
            val x = when {
              position.endsWith("right") -> {
                numPaint.textAlign = Paint.Align.RIGHT
                pageW - 24f
              }
              else -> {
                numPaint.textAlign = Paint.Align.CENTER
                pageW / 2f
              }
            }
            canvas.drawText(label, x, y, numPaint)
            document.finishPage(dstPage)
          } finally {
            if (!bmp.isRecycled) bmp.recycle()
          }
        }

        val fileName = options?.getString("outputFileName")?.takeIf { it.isNotBlank() }
          ?: "ToolKliq_Numbered_${System.currentTimeMillis()}.pdf"
        val outFile = writePdfDocument(document, fileName)
        promise.resolve(buildPdfResult(outFile, totalInputBytes, totalPages))
      } catch (e: Exception) {
        promise.reject("PDF_NUMBER_ERROR", e.message ?: "Failed to add page numbers", e)
      } finally {
        try { renderer?.close() } catch (_: Exception) {}
        try { pfd?.close() } catch (_: Exception) {}
        try { tempFile?.delete() } catch (_: Exception) {}
        try { document.close() } catch (_: Exception) {}
      }
    }
  }

  @ReactMethod
  fun cropPdf(uriString: String, options: ReadableMap?, promise: Promise) {
    executor.execute {
      val document = PdfDocument()
      var tempFile: File? = null
      var pfd: ParcelFileDescriptor? = null
      var renderer: PdfRenderer? = null
      try {
        val uri = parseUri(uriString)
        val totalInputBytes = resolveByteLength(uri)
        val marginPct = if (options != null && options.hasKey("marginPct")) {
          options.getDouble("marginPct").coerceIn(2.0, 35.0) / 100.0
        } else 0.10

        val pair = openPdfDescriptor(uri)
        pfd = pair.first
        tempFile = pair.second
        renderer = PdfRenderer(pfd)
        if (renderer.pageCount == 0) {
          throw IllegalStateException("Input PDF has no pages")
        }

        val paint = Paint(Paint.FILTER_BITMAP_FLAG or Paint.ANTI_ALIAS_FLAG)
        for (p in 0 until renderer.pageCount) {
          val srcPage = renderer.openPage(p)
          val pageW = max(1, srcPage.width)
          val pageH = max(1, srcPage.height)
          val scale = computeRenderScale(pageW, pageH)
          val bmpW = max(1, (pageW * scale).roundToInt())
          val bmpH = max(1, (pageH * scale).roundToInt())
          val bmp = Bitmap.createBitmap(bmpW, bmpH, Bitmap.Config.ARGB_8888)
          try {
            Canvas(bmp).drawColor(Color.WHITE)
            srcPage.render(bmp, null, null, PdfRenderer.Page.RENDER_MODE_FOR_PRINT)
            srcPage.close()

            val cropX = (bmpW * marginPct).roundToInt()
            val cropY = (bmpH * marginPct).roundToInt()
            val innerW = max(16, bmpW - cropX * 2)
            val innerH = max(16, bmpH - cropY * 2)
            val outPtW = max(36, (pageW * (1.0 - marginPct * 2.0)).roundToInt())
            val outPtH = max(36, (pageH * (1.0 - marginPct * 2.0)).roundToInt())

            val pageInfo = PdfDocument.PageInfo.Builder(outPtW, outPtH, p + 1).create()
            val dstPage = document.startPage(pageInfo)
            val srcRect = android.graphics.Rect(cropX, cropY, cropX + innerW, cropY + innerH)
            dstPage.canvas.drawBitmap(
              bmp,
              srcRect,
              RectF(0f, 0f, outPtW.toFloat(), outPtH.toFloat()),
              paint,
            )
            document.finishPage(dstPage)
          } finally {
            if (!bmp.isRecycled) bmp.recycle()
          }
        }

        val fileName = options?.getString("outputFileName")?.takeIf { it.isNotBlank() }
          ?: "ToolKliq_Cropped_${System.currentTimeMillis()}.pdf"
        val outFile = writePdfDocument(document, fileName)
        promise.resolve(buildPdfResult(outFile, totalInputBytes, renderer.pageCount))
      } catch (e: Exception) {
        promise.reject("PDF_CROP_ERROR", e.message ?: "Failed to crop PDF", e)
      } finally {
        try { renderer?.close() } catch (_: Exception) {}
        try { pfd?.close() } catch (_: Exception) {}
        try { tempFile?.delete() } catch (_: Exception) {}
        try { document.close() } catch (_: Exception) {}
      }
    }
  }

  @ReactMethod
  fun organizePdf(
    uriString: String,
    orderedPageIndices: ReadableArray,
    options: ReadableMap?,
    promise: Promise,
  ) {
    // Reuses splitPdf logic which iterates in the exact order provided (allowing reorder/duplicates).
    splitPdf(uriString, orderedPageIndices, options, promise)
  }

  private fun drawFittedCard(
    canvas: Canvas,
    bitmap: Bitmap,
    bounds: RectF,
    imgPaint: Paint,
    borderPaint: Paint,
  ) {
    canvas.drawRoundRect(bounds, 10f, 10f, borderPaint)
    val pad = 8f
    val innerW = bounds.width() - pad * 2f
    val innerH = bounds.height() - pad * 2f
    val scale = min(innerW / bitmap.width, innerH / bitmap.height)
    val drawW = bitmap.width * scale
    val drawH = bitmap.height * scale
    val left = bounds.left + (bounds.width() - drawW) / 2f
    val top = bounds.top + (bounds.height() - drawH) / 2f
    canvas.drawBitmap(bitmap, null, RectF(left, top, left + drawW, top + drawH), imgPaint)
  }

  private fun computeRenderScale(width: Int, height: Int): Float {
    val maxSide = max(width, height).toFloat()
    val desired = 2.0f
    return if (maxSide * desired > MAX_BITMAP_EDGE) {
      MAX_BITMAP_EDGE / maxSide
    } else {
      desired
    }
  }

  private fun writePdfDocument(document: PdfDocument, fileName: String): File {
    val workDir = File(reactContext.cacheDir, "toolkliq_work").apply { mkdirs() }
    val outFile = File(workDir, fileName)
    FileOutputStream(outFile).use { fos ->
      document.writeTo(fos)
      fos.flush()
    }
    return outFile
  }

  private fun buildPdfResult(outFile: File, originalBytes: Long, pageCount: Int) =
    Arguments.createMap().apply {
      putString("outputPath", outFile.absolutePath)
      putString("outputUri", Uri.fromFile(outFile).toString())
      putString("fileName", outFile.name)
      putString("mimeType", "application/pdf")
      putDouble("originalBytes", originalBytes.toDouble())
      putDouble("outputBytes", outFile.length().toDouble())
      putInt("pageCount", pageCount)
    }

  private fun openPdfDescriptor(uri: Uri): Pair<ParcelFileDescriptor, File?> {
    return if (uri.scheme == "file" || uri.scheme == null) {
      val file = File(uri.path ?: uri.toString())
      Pair(ParcelFileDescriptor.open(file, ParcelFileDescriptor.MODE_READ_ONLY), null)
    } else {
      // Copy content:// stream to a temp file for reliable seekable PdfRenderer access.
      val temp = File.createTempFile("fk_pdf_", ".pdf", reactContext.cacheDir)
      reactContext.contentResolver.openInputStream(uri)?.use { input ->
        FileOutputStream(temp).use { output -> input.copyTo(output) }
      } ?: throw IllegalStateException("Cannot open PDF URI")
      Pair(ParcelFileDescriptor.open(temp, ParcelFileDescriptor.MODE_READ_ONLY), temp)
    }
  }

  private fun decodeNormalizedBitmap(uri: Uri, maxEdge: Int): Bitmap? {
    val boundsOpts = BitmapFactory.Options().apply { inJustDecodeBounds = true }
    openStream(uri)?.use { BitmapFactory.decodeStream(it, null, boundsOpts) }
    if (boundsOpts.outWidth <= 0 || boundsOpts.outHeight <= 0) return null

    var sample = 1
    var w = boundsOpts.outWidth
    var h = boundsOpts.outHeight
    while (max(w, h) > maxEdge * 2) {
      sample *= 2
      w /= 2
      h /= 2
    }

    val decodeOpts = BitmapFactory.Options().apply {
      inSampleSize = sample
      inPreferredConfig = Bitmap.Config.ARGB_8888
    }
    val decoded = openStream(uri)?.use { BitmapFactory.decodeStream(it, null, decodeOpts) } ?: return null
    val orientation = try {
      openStream(uri)?.use {
        ExifInterface(it).getAttributeInt(
          ExifInterface.TAG_ORIENTATION,
          ExifInterface.ORIENTATION_NORMAL,
        )
      } ?: ExifInterface.ORIENTATION_NORMAL
    } catch (_: Exception) {
      ExifInterface.ORIENTATION_NORMAL
    }

    val matrix = Matrix()
    when (orientation) {
      ExifInterface.ORIENTATION_ROTATE_90 -> matrix.postRotate(90f)
      ExifInterface.ORIENTATION_ROTATE_180 -> matrix.postRotate(180f)
      ExifInterface.ORIENTATION_ROTATE_270 -> matrix.postRotate(270f)
      ExifInterface.ORIENTATION_FLIP_HORIZONTAL -> matrix.preScale(-1f, 1f)
      ExifInterface.ORIENTATION_FLIP_VERTICAL -> matrix.preScale(1f, -1f)
      else -> return decoded
    }
    val rotated = Bitmap.createBitmap(decoded, 0, 0, decoded.width, decoded.height, matrix, true)
    if (rotated !== decoded) decoded.recycle()
    return rotated
  }

  private fun resolveByteLength(uri: Uri): Long {
    return try {
      if (uri.scheme == "file" || uri.scheme == null) {
        val f = File(uri.path ?: uri.toString())
        if (f.exists()) f.length() else 0L
      } else {
        reactContext.contentResolver.openAssetFileDescriptor(uri, "r")?.use {
          if (it.length >= 0) it.length else 0L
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

  private fun parseUri(raw: String): Uri {
    return if (raw.startsWith("content://") || raw.startsWith("file://")) {
      Uri.parse(raw)
    } else {
      Uri.fromFile(File(raw))
    }
  }
}
