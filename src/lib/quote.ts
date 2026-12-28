export function quoteTotal(q: { quantity: number; unit_price_paise: number; gst_percent: number | string }) {
  const net = q.quantity * q.unit_price_paise, gst = Math.round((net * Number(q.gst_percent)) / 100)
  return { net, gst, total: net + gst }
}
