// Uploaded visuals are shrunk in the browser before they go to Storage
// (PDFs become one image per page, see below):
// resized to no wider than 1600px (and no taller than 6000px, so a long
// landing page or email screenshot keeps its width) and saved as WebP.
// Where the browser can't write WebP (older Safari) it falls back to JPEG,
// or PNG for an image with see-through parts. If the result isn't smaller
// than the original, the original is kept. Animated GIFs are left alone,
// since redrawing one keeps only its first frame.

export const MAX_WIDTH = 1600
export const MAX_HEIGHT = 6000
export const QUALITY = 0.8

/** The size to draw at: never bigger than the original, within the limits, ratio kept. */
export function targetSize(width, height, maxW = MAX_WIDTH, maxH = MAX_HEIGHT) {
  if (!width || !height) return { width: 0, height: 0 }
  const scale = Math.min(1, maxW / width, maxH / height)
  return { width: Math.max(1, Math.round(width * scale)), height: Math.max(1, Math.round(height * scale)) }
}

/** "Ad screenshot.PNG" -> "Ad screenshot.webp" */
export function renameExt(name, ext) {
  const base = String(name || 'image').replace(/\.[^./\\]+$/, '')
  return `${base || 'image'}.${ext}`
}

const EXT = { 'image/webp': 'webp', 'image/jpeg': 'jpg', 'image/png': 'png' }

function toBlob(canvas, type, quality) {
  return new Promise(resolve => canvas.toBlob(b => resolve(b), type, quality))
}

function hasTransparency(ctx, width, height) {
  const { data } = ctx.getImageData(0, 0, width, height)
  for (let i = 3; i < data.length; i += 4) if (data[i] < 255) return true
  return false
}

async function isAnimatedGif(file) {
  if (file.type !== 'image/gif') return false
  const bytes = new Uint8Array(await file.arrayBuffer())
  // More than one image descriptor after a graphic control block means frames.
  let frames = 0
  for (let i = 0; i < bytes.length - 9; i++) {
    if (bytes[i] === 0x21 && bytes[i + 1] === 0xf9 && bytes[i + 2] === 0x04 && bytes[i + 8] === 0x00 && (bytes[i + 9] === 0x2c || bytes[i + 9] === 0x21)) {
      if (++frames > 1) return true
    }
  }
  return false
}

async function decode(file) {
  if (typeof createImageBitmap === 'function') {
    try { return await createImageBitmap(file, { imageOrientation: 'from-image' }) } catch { /* fall through */ }
  }
  const url = URL.createObjectURL(file)
  try {
    const img = new Image()
    img.src = url
    await img.decode()
    return img
  } finally {
    URL.revokeObjectURL(url)
  }
}

/**
 * Draw an image source (an image, bitmap or canvas) onto a canvas at its
 * target size and encode it as small as we can. Returns a Blob with its type.
 */
export async function encodeSmall(source, srcWidth, srcHeight) {
  const { width, height } = targetSize(srcWidth, srcHeight)
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d', { willReadFrequently: true })
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(source, 0, 0, width, height)

  let blob = await toBlob(canvas, 'image/webp', QUALITY)
  if (!blob || blob.type !== 'image/webp') {
    blob = hasTransparency(ctx, width, height)
      ? await toBlob(canvas, 'image/png')
      : await toBlob(canvas, 'image/jpeg', QUALITY)
  }
  canvas.width = canvas.height = 0
  return blob
}

/**
 * Shrink one image File. Returns a new File (WebP where the browser can),
 * or the original when it's not an image we can redraw or nothing is saved.
 */
export async function shrinkImage(file) {
  if (typeof document === 'undefined' || !file?.type?.startsWith('image/')) return file
  if (file.type === 'image/svg+xml' || await isAnimatedGif(file)) return file
  let source
  try { source = await decode(file) } catch { return file }
  const w = source.naturalWidth || source.width
  const h = source.naturalHeight || source.height
  const blob = await encodeSmall(source, w, h)
  source.close?.()
  if (!blob || blob.size >= file.size) return file
  return new File([blob], renameExt(file.name, EXT[blob.type] || 'webp'), { type: blob.type, lastModified: Date.now() })
}

// ─── PDFs ───────────────────────────────────────────────────────────────
// A PDF isn't stored as a PDF: each page is drawn in the browser and kept as
// its own small WebP, so it shows in the gallery like any screenshot. Only
// the first MAX_PDF_PAGES pages are kept. pdf.js is loaded only when a PDF
// is dropped, so it adds nothing to the app's first load.

export const MAX_PDF_PAGES = 10

/** "Brief.pdf", page 2 of 3 -> "Brief - page 2.webp"; a one-page PDF keeps its name. */
export function pageName(name, page, pages, ext = 'webp') {
  const base = String(name || 'document').replace(/\.pdf$/i, '') || 'document'
  return pages > 1 ? `${base} - page ${page}.${ext}` : `${base}.${ext}`
}

export const isPdf = file => file?.type === 'application/pdf' || /\.pdf$/i.test(file?.name || '')

/** Turn a PDF File into small image Files, one per page (up to MAX_PDF_PAGES). */
export async function pdfToImages(file) {
  const [pdfjs, { default: workerUrl }] = await Promise.all([
    import('pdfjs-dist'),
    import('pdfjs-dist/build/pdf.worker.min.mjs?url'),
  ])
  pdfjs.GlobalWorkerOptions.workerSrc = workerUrl
  let doc
  try {
    doc = await pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()), isEvalSupported: false }).promise
  } catch (err) {
    throw new Error(err?.name === 'PasswordException' ? 'That PDF has a password, so it can\'t be shown' : 'That PDF couldn\'t be read')
  }
  try {
    const pages = Math.min(doc.numPages, MAX_PDF_PAGES)
    const out = []
    for (let n = 1; n <= pages; n++) {
      const page = await doc.getPage(n)
      const base = page.getViewport({ scale: 1 })
      // Draw sharp enough for MAX_WIDTH, then encodeSmall sizes it down.
      const scale = Math.min(3, Math.max(1, MAX_WIDTH / base.width))
      const viewport = page.getViewport({ scale })
      const canvas = document.createElement('canvas')
      canvas.width = Math.ceil(viewport.width)
      canvas.height = Math.ceil(viewport.height)
      const ctx = canvas.getContext('2d')
      ctx.fillStyle = '#ffffff'
      ctx.fillRect(0, 0, canvas.width, canvas.height)
      await page.render({ canvasContext: ctx, viewport }).promise
      const blob = await encodeSmall(canvas, canvas.width, canvas.height)
      canvas.width = canvas.height = 0
      page.cleanup()
      if (!blob) throw new Error('That PDF couldn\'t be turned into images')
      out.push(new File([blob], pageName(file.name, n, pages, EXT[blob.type] || 'webp'), { type: blob.type, lastModified: Date.now() }))
    }
    return { files: out, skipped: Math.max(0, doc.numPages - pages) }
  } finally {
    doc.destroy()
  }
}

/**
 * What actually gets stored for one dropped file: images shrunk, a PDF as
 * one image per page. Returns { files, skipped } (skipped: PDF pages left off).
 */
export async function prepareVisuals(file) {
  if (isPdf(file)) return pdfToImages(file)
  return { files: [await shrinkImage(file)], skipped: 0 }
}
