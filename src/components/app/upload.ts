import { uploadImage } from '@/app/staff/content-actions'
import { shrinkImage } from '@/lib/shrink-image'

export async function sendPicture(file: File): Promise<{ url: string; width: number; height: number } | { error: string }> {
  try {
    const { blob, width, height } = await shrinkImage(file), form = new FormData()
    form.set('file', blob, 'picture')
    const { url, error } = await uploadImage(form)
    return url ? { url, width, height } : { error: error ?? 'The picture could not be saved.' }
  } catch { return { error: 'This picture could not be used. Please choose a JPG, PNG or WebP file.' } }
}
