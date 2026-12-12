import {createHash} from 'node:crypto';
import {resolveSession} from './_account-session.js';
import {subject, text, html} from './_subscription-test-template.js';

const ORIGIN = 'https://chari.by';
const safeEmail = (s) => typeof s === 'string' && s.length <= 254 &&
 /^[A-Za-z0-9.!#$%&'*+/=?^_`{|}~-]+@[A-Za-z0-9](?:[A-Za-z0-9.-]*[A-Za-z0-9])?\.[A-Za-z]{2,}$/.test(s);
const allowedFrom = (s) => typeof s === 'string' && /^CHARI MAIL CLUB <[a-z0-9._+-]+@(?:[a-z0-9-]+\.)*chari\.by>$/i.test(s);
const userId = /^[a-f\d]{8}-(?:[a-f\d]{4}-){3}[a-f\d]{12}$/i;
const sku = /^[a-z0-9_-]{1,48}$/i;
const sandboxSubscription = (cart) => Array.isArray(cart) && cart.length <= 40 &&
 cart.every(id => typeof id === 'string' && sku.test(id)) &&
 cart.filter(id => id === 'club01').length === 1;

// Shared cap of 30 attempts per UTC day; at most one attempt per verified
// account in any 24-hour window. Reserve before the outbound request, even
// if the provider times out: an unknown delivery must not cause duplicates.
const RESERVE = `
if redis.call('EXISTS', KEYS[1]) == 1 then return 'duplicate' end
local n = tonumber(redis.call('GET', KEYS[2]) or '0')
if n >= 30 then return 'limited' end
redis.call('SET', KEYS[1], '1', 'EX', 86400)
if redis.call('INCR', KEYS[2]) == 1 then redis.call('EXPIRE', KEYS[2], 86400) end
return 'reserved'`;

async function reserve(fetcher, kvUrl, kvToken, accountHash, day) {
 const endpoint = new URL(kvUrl);
 if (endpoint.protocol !== 'https:' || endpoint.username || endpoint.password || endpoint.search || endpoint.hash) throw Error();
 const response = await fetcher(new URL('pipeline', endpoint.href.replace(/\/?$/, '/')), {
  method:'POST', headers:{Authorization:'Bearer '+kvToken,'Content-Type':'application/json'},
  body:JSON.stringify([['EVAL', RESERVE, 2, 'chari:checkout-test:account:'+accountHash, 'chari:checkout-test:daily:'+day]]),
  signal:AbortSignal.timeout(2500), cache:'no-store', redirect:'error',
 });
 if (!response.ok) throw Error();
 const rows = await response.json();
 if (!rows[0] || rows[0].error) throw Error();
 return rows[0].result;
}

export function makeHandler({session = resolveSession, fetcher = (...args) => fetch(...args), env = process.env, now = () => new Date()} = {}) {
 return async function handler(req,res) {
  const reply = (code,status) => res.status(code).json({status});
  res.setHeader('Cache-Control','private, no-store');
  if (req.method !== 'POST') { res.setHeader('Allow','POST'); return reply(405,'unavailable'); }
  if (req.headers.origin !== ORIGIN || req.headers.host !== new URL(ORIGIN).host ||
      (req.headers['sec-fetch-site'] && req.headers['sec-fetch-site'] !== 'same-origin') ||
      !/^application\/json(?:\s*;|$)/i.test(String(req.headers['content-type']||''))) {
    return reply(403,'unavailable');
  }

  const input = req.body;
  if (!input || typeof input !== 'object' || Array.isArray(input) ||
      Object.keys(input).some(k => k !== 'outcome' && k !== 'cart')) return reply(400,'unavailable');
  if (input.outcome !== 'success' || !sandboxSubscription(input.cart)) return reply(200,'skipped');
  const url = env.CHARI_SUPABASE_URL, key = env.CHARI_SUPABASE_PUBLISHABLE_KEY;
  const kvUrl = env.KV_REST_API_URL || env.UPSTASH_REDIS_REST_URL;
  const kvToken = env.KV_REST_API_TOKEN || env.UPSTASH_REDIS_REST_TOKEN;
  const resendKey = env.CHARI_CHECKOUT_RESEND_API_KEY || env.RESEND_API_KEY;
  const from = env.CHARI_CHECKOUT_EMAIL_FROM;
  if (env.VERCEL_ENV !== 'production' || env.CHARI_EMAIL_PUBLIC !== '1' ||
      env.CHARI_CHECKOUT_TEST_EMAIL !== '1' || !resendKey || !allowedFrom(from) || !kvUrl || !kvToken ||
      !/^https:\/\/[a-z0-9]+\.supabase\.co$/.test(url||'') || !/^sb_publishable_[a-zA-Z0-9_-]+$/.test(key||'')) {
   return reply(503,'disabled');
  }
  try {
   const currentSession = await session(req);
   if (!currentSession) return reply(401,'sign_in');
   const who = await fetcher(url+'/auth/v1/user', {
    headers:{apikey:key,Authorization:'Bearer '+currentSession.access},
    signal:AbortSignal.timeout(6000),cache:'no-store',redirect:'error',
   });
   if (who.status === 401 || who.status === 403) return reply(401,'sign_in');
   if (!who.ok) throw Error();
   const user = await who.json();
   if (!userId.test(user.id) || user.is_anonymous || !user.email_confirmed_at || !safeEmail(user.email)) {
    return reply(401,'sign_in');
   }
   const hash = createHash('sha256').update('chari-test:'+user.id.toLowerCase()).digest('hex');
   const day = now().toISOString().slice(0,10);
   const grant = await reserve(fetcher,kvUrl,kvToken,hash,day);
   if (grant === 'duplicate' || grant === 'limited') return reply(429,grant);
   if (grant !== 'reserved') throw Error();
   const accepted = await fetcher('https://api.resend.com/emails',{
    method:'POST',
    headers:{Authorization:'Bearer '+resendKey,'Content-Type':'application/json','Idempotency-Key':'chari-checkout-test/'+day+'/'+hash},
    body:JSON.stringify({from,to:[user.email],subject,text,html}),
    cache:'no-store',redirect:'error',signal:AbortSignal.timeout(6000),
   });
   if (!accepted.ok || typeof (await accepted.json()).id !== 'string') throw Error();
   return reply(200,'accepted');
  } catch {
   return reply(502,'unavailable');
  }
 };
}
export default makeHandler();
