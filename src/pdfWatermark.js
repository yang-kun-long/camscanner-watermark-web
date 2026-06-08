import { jsPDF } from 'jspdf'
import * as pdfjsLib from 'pdfjs-dist'
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.mjs?url'

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl

const PATCH_X_RATIO = 0.748
const PATCH_Y_RATIO = 0.928
const PATCH_WIDTH_RATIO = 0.244
const PATCH_HEIGHT_RATIO = 0.064

export function buildOutputName(filename, suffix = '-去水印', extension = '.pdf') {
  const normalized = filename || '处理结果.pdf'
  const dotIndex = normalized.lastIndexOf('.')
  const stem = dotIndex > 0 ? normalized.slice(0, dotIndex) : normalized
  return `${stem}${suffix}${extension}`
}

export function getWatermarkPatch(width, height) {
  return {
    x: Math.round(width * PATCH_X_RATIO),
    y: Math.round(height * PATCH_Y_RATIO),
    width: Math.round(width * PATCH_WIDTH_RATIO),
    height: Math.round(height * PATCH_HEIGHT_RATIO),
  }
}

export function getExportDimensions(width, height) {
  return {
    orientation: width > height ? 'landscape' : 'portrait',
    width,
    height,
  }
}

export function eraseCamScannerPatch(canvas) {
  const ctx = canvas.getContext('2d', { willReadFrequently: true })
  const patch = getWatermarkPatch(canvas.width, canvas.height)

  ctx.save()
  ctx.fillStyle = '#ffffff'
  ctx.fillRect(patch.x, patch.y, patch.width, patch.height)
  ctx.restore()

  return patch
}

export async function renderPdfPages(file, options = {}) {
  const {
    scale = 2.35,
    imageQuality = 0.88,
    onProgress = () => {},
  } = options

  const buffer = await file.arrayBuffer()
  const pdf = await pdfjsLib.getDocument({ data: buffer }).promise
  const pages = []

  for (let pageNumber = 1; pageNumber <= pdf.numPages; pageNumber += 1) {
    const page = await pdf.getPage(pageNumber)
    const viewport = page.getViewport({ scale })
    const canvas = document.createElement('canvas')
    canvas.width = Math.floor(viewport.width)
    canvas.height = Math.floor(viewport.height)

    const context = canvas.getContext('2d', { willReadFrequently: true })
    await page.render({ canvasContext: context, viewport }).promise
    const patch = eraseCamScannerPatch(canvas)

    pages.push({
      pageNumber,
      width: canvas.width,
      height: canvas.height,
      patch,
      dataUrl: canvas.toDataURL('image/jpeg', imageQuality),
    })

    onProgress({
      pageNumber,
      totalPages: pdf.numPages,
      percent: Math.round((pageNumber / pdf.numPages) * 100),
    })
  }

  await pdf.destroy()
  return pages
}

export function pagesToPdfBlob(pages) {
  if (!pages.length) {
    throw new Error('没有可导出的页面')
  }

  const first = getExportDimensions(pages[0].width, pages[0].height)
  const doc = new jsPDF({
    orientation: first.orientation,
    unit: 'px',
    format: [first.width, first.height],
    compress: true,
  })

  pages.forEach((page, index) => {
    if (index > 0) {
      const size = getExportDimensions(page.width, page.height)
      doc.addPage([size.width, size.height], size.orientation)
    }
    doc.addImage(page.dataUrl, 'JPEG', 0, 0, page.width, page.height)
  })

  return doc.output('blob')
}

export async function removeCamScannerWatermark(file, options = {}) {
  const pages = await renderPdfPages(file, options)
  const pdfBlob = pagesToPdfBlob(pages)

  return {
    pages,
    pdfBlob,
    outputName: buildOutputName(file.name),
  }
}

export function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  document.body.appendChild(link)
  link.click()
  link.remove()
  URL.revokeObjectURL(url)
}
