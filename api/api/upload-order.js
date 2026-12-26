// Saves the order PDF online and returns a link that goes into the WhatsApp message.
import { put, list } from '@vercel/blob';

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ error: 'POST only' });
  }
  try {
    const { orderNo, pdf } = req.body || {};
    if (!/^VVC20\d{2}\d{3,}$/.test(String(orderNo || '')) || typeof pdf !== 'string') {
      return res.status(400).json({ error: 'Bad request' });
    }
    if (pdf.length > 5500000) return res.status(413).json({ error: 'PDF is too large' });

    const buf = Buffer.from(pdf, 'base64');
    if (buf.length < 500 || buf.subarray(0, 5).toString('latin1') !== '%PDF-') {
      return res.status(400).json({ error: 'That is not a PDF' });
    }

    // only numbers handed out by /api/reserve-order are accepted, and only once each
    const reserved = await list({ prefix: `orders/${orderNo}.reserved`, limit: 1 });
    if (!reserved.blobs.length) return res.status(403).json({ error: 'Order number was not reserved' });
    const existing = await list({ prefix: `orders/${orderNo}-`, limit: 1 });
    if (existing.blobs.length) return res.status(409).json({ error: 'This order already has a PDF' });

    // a random suffix is added to the file name, so the link cannot be guessed
    const blob = await put(`orders/${orderNo}.pdf`, buf, {
      access: 'public',
      addRandomSuffix: true,
      contentType: 'application/pdf',
    });
    return res.status(200).json({ url: blob.url });
  } catch (e) {
    console.error('upload-order failed', e);
    return res.status(500).json({ error: 'Could not save the PDF', detail: String((e && e.message) || e).slice(0, 200) });
  }
}