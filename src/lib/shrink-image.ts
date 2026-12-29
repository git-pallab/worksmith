/** Makes a photo small enough for the website, in the browser. This also removes hidden data such as where it was taken. */
export async function shrinkImage(file: File, longest = 1600): Promise<{ blob: Blob; width: number; height: number }> {
  const picture = await createImageBitmap(file), scale = Math.min(1, longest / Math.max(picture.width, picture.height))
  const width = Math.max(1, Math.round(picture.width * scale)), height = Math.max(1, Math.round(picture.height * scale))
  const canvas = Object.assign(document.createElement('canvas'), { width, height }), ctx = canvas.getContext('2d')!
  const save = (type: string, quality: number) => new Promise<Blob | null>(r => canvas.toBlob(r, type, quality))
  ctx.drawImage(picture, 0, 0, width, height)
  let type = 'image/webp'
  if ((await save(type, 0.8))?.type !== type) {
    // Safari cannot make WebP files. JPG has no transparency, so put white behind.
    type = 'image/jpeg'; ctx.globalCompositeOperation = 'destination-over'; ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, width, height)
  }
  for (const quality of [0.82, 0.65, 0.45]) { const blob = await save(type, quality); if (blob && blob.size < 1_500_000) return { blob, width, height } }
  throw new Error('too large')
}
