export function quoteTotal(q: { quantity: number; unit_price_paise: number; gst_percent: number | string }) {
  const net = q.quantity * q.unit_price_paise, gst = 2 * Math.round((net * Number(q.gst_percent)) / 200) // CGST and SGST are equal halves
  return { net, gst, total: net + gst }
}
