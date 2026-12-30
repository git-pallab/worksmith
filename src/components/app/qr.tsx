import { renderSVG } from 'uqr'
import { fullUrl } from '@/lib/desk'

/** A QR code for a staff-only page: scanning it shows nothing to anyone else. */
export async function Qr({ path, label }: { path: string; label: string }) {
  const svg = renderSVG(await fullUrl(path), { ecc: 'M', border: 1 })
  return <div role="img" aria-label={label} className="w-54 bg-white [&>svg]:h-auto [&>svg]:w-full" dangerouslySetInnerHTML={{ __html: svg }} />
}
