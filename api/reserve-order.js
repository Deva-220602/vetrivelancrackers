// Gives every order a unique number such as VVC2027001, VVC2027002 ...
// The number is "reserved" by saving a tiny marker file in Vercel Blob. A number that is
// already taken cannot be saved twice, so two customers can never get the same number.
import { put, list } from '@vercel/blob';

const PREFIX = 'VVC';

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ error: 'POST only' });
  }
  try {
    const year = Number((req.body || {}).year) || new Date().getFullYear();
    if (year < 2026 || year > 2100) return res.status(400).json({ error: 'Bad year' });

    // find the highest number used so far this year
    const pattern = new RegExp(`^orders/${PREFIX}${year}(\\d{3,})`);
    let max = 0;
    let cursor;
    do {
      const page = await list({ prefix: `orders/${PREFIX}${year}`, cursor, limit: 1000 });
      for (const b of page.blobs) {
        const m = b.pathname.match(pattern);
        if (m) max = Math.max(max, parseInt(m[1], 10));
      }
      cursor = page.hasMore ? page.cursor : undefined;
    } while (cursor);

    // reserve the next free number (retry if someone else took it a moment ago)
    for (let n = max + 1; n <= max + 8; n++) {
      const orderNo = `${PREFIX}${year}${String(n).padStart(3, '0')}`;
      try {
        await put(`orders/${orderNo}.reserved`, 'reserved', {
          access: 'public',
          addRandomSuffix: false,
          allowOverwrite: false,
          contentType: 'text/plain',
        });
        return res.status(200).json({ orderNo });
      } catch (e) {
        if (!/already exists/i.test(String((e && e.message) || e))) throw e;
      }
    }
    return res.status(503).json({ error: 'Busy, please try again' });
  } catch (e) {
    console.error('reserve-order failed', e);
    return res.status(500).json({ error: 'Could not reserve an order number', detail: String((e && e.message) || e).slice(0, 200) });
  }
}