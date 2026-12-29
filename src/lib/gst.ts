const chars = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ'

/** Checks the format and the final check character, which catches most typing mistakes. */
export function gstinValid(v: string) {
  if (!/^\d{2}[A-Z]{5}\d{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/.test(v)) return false
  const sum = [...v.slice(0, 14)].reduce((n, c, i) => { const p = chars.indexOf(c) * (i % 2 ? 2 : 1); return n + Math.floor(p / 36) + (p % 36) }, 0)
  return chars[(36 - (sum % 36)) % 36] === v[14]
}
