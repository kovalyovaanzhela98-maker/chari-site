import { timingSafeEqual } from 'node:crypto';

// Scheduled health check: no access to customer data or analytics counters.
export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'GET') return res.status(405).end();
  const secret = process.env.CRON_SECRET || '';
  const expected = Buffer.from('Bearer ' + secret);
  const supplied = Buffer.from(String(req.headers.authorization || ''));
  if (!secret || expected.length !== supplied.length || !timingSafeEqual(expected, supplied)) {
    return res.status(401).end();
  }
  const url = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.KV_REST_API_READ_ONLY_TOKEN || process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;
  if (!url || !token) return res.status(503).json({ok:false});
  try {
    const response = await fetch(url.replace(/\/$/, '') + '/ping', {
      headers: { Authorization: 'Bearer ' + token },
      cache: 'no-store',
      signal: AbortSignal.timeout(6000),
    });
    const data = await response.json();
    if (!response.ok || data.result !== 'PONG') throw new Error('redis_unavailable');
    console.info('redis_health: ok');
    return res.status(200).json({ok:true});
  } catch {
    console.error('redis_health: unavailable');
    return res.status(503).json({ok:false});
  }
}
