// Uploaded files (Blueprint and plan visuals) are shrunk to small WebP
// images in the browser first (uploadVisuals), then live in the Supabase Storage
// bucket `attachments` (migration 027). The bucket is public to read, so a
// file's URL works in the client view and the printed PDF; only signed-in
// team members can upload or delete.
//
// Rows keep the path in `storage_path`, which is what deleteAttachment
// takes. Rows moved from the WordPress build had a `media_id` instead; their
// files were copied into the bucket too, under blueprint/<element id>/.

import { supabase } from './supabase'
import { generateId } from './constants'
import { prepareVisuals } from './shrinkImage'

const BUCKET = 'attachments'
const MAX_BYTES = 20 * 1024 * 1024

const safeName = name => String(name || 'file').normalize('NFKD').replace(/[^\w.-]+/g, '-').replace(/-+/g, '-').slice(-120)

/**
 * Upload what someone dropped under `folder`: an image shrunk to WebP, or a
 * PDF as one small WebP per page (lib/shrinkImage.js), so the bucket only
 * ever holds small images. Returns { uploaded: [...as uploadAttachment],
 * skipped } where skipped is PDF pages past the limit.
 */
export async function uploadVisuals(original, folder) {
  if (!original) throw new Error('No file chosen')
  const isImage = original.type?.startsWith('image/')
  const isPdf = original.type === 'application/pdf' || /\.pdf$/i.test(original.name || '')
  if (!isImage && !isPdf) throw new Error('Only images and PDFs can be added')
  const { files, skipped } = await prepareVisuals(original)
  const uploaded = []
  for (const f of files) uploaded.push(await uploadAttachment(f, folder))
  return { uploaded, skipped }
}

/**
 * Upload one image or PDF as it is under `folder` (e.g. "blueprint/<element id>").
 * Returns { storage_path, url, thumb_url, filename, mime, size }; throws
 * with a plain reason when the file is refused.
 */
export async function uploadAttachment(file, folder) {
  if (!file) throw new Error('No file chosen')
  const isImage = file.type?.startsWith('image/')
  if (!isImage && file.type !== 'application/pdf') throw new Error('Only images and PDFs can be added')
  if (file.size > MAX_BYTES) throw new Error('That file is over 20 MB')
  if (!supabase) {
    const url = URL.createObjectURL(file)
    return { storage_path: null, url, thumb_url: isImage ? url : null, filename: file.name, mime: file.type, size: file.size }
  }
  const path = `${folder}/${generateId().slice(0, 8)}-${safeName(file.name)}`
  const { error } = await supabase.storage.from(BUCKET).upload(path, file, { contentType: file.type, upsert: false })
  if (error) throw new Error(error.message || 'The upload failed')
  const { data } = supabase.storage.from(BUCKET).getPublicUrl(path)
  return { storage_path: path, url: data.publicUrl, thumb_url: isImage ? data.publicUrl : null, filename: file.name, mime: file.type, size: file.size }
}

/** Delete an uploaded file once nothing shows it any more. Quiet on failure. */
export async function deleteAttachment(path) {
  if (!supabase || !path) return
  const { error } = await supabase.storage.from(BUCKET).remove([path])
  if (error) console.error('Attachment delete error:', error)
}
