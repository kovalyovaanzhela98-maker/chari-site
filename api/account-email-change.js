import {createHash, randomBytes} from 'node:crypto';

const COOKIE='__Host-chari_session';
const ORIGIN='https://chari.by';
const REDIRECT=ORIGIN+'/#account';
const safeEmail = (value) => typeof value === 'string' && value.length <= 254 && /^[^\s@\u0000-\u001f\u007f]+@[^\s@\u0000-\u001f\u007f]+\.[^\s@\u0000-\u001f\u007f]+$/.test(value);
const validToken = value => /^[\w.\-]{20,3000}$/.test(value || '');
const send = (res,status,value) => res.status(status).json(value);
const expired = (res) => send(res,401,{error:'Сеанс истёк. Войди снова, чтобы поменять почту'});

export default async function handler(req,res) {
 res.setHeader('Cache-Control','private, no-store');
 if (req.method !== 'POST') {
  res.setHeader('Allow','POST'); return send(res,405,{error:'Метод не поддерживается'});
 }
 if (req.headers.origin !== ORIGIN || req.headers.host !== new URL(ORIGIN).host ||
     !/^application\/json(?:\s*;|$)/i.test(String(req.headers['content-type']||''))) {
  return send(res,403,{error:'Запрос не с сайта CHARI'});
 }
 const token=String(req.headers.cookie||'').split(';').map(s=>s.trim()).find(s=>s.startsWith(COOKIE+'='))?.slice(COOKIE.length+1);
 if (!validToken(token)) return expired(res);
 const url=process.env.CHARI_SUPABASE_URL, key=process.env.CHARI_SUPABASE_PUBLISHABLE_KEY;
 if (process.env.VERCEL_ENV!=='production' || process.env.CHARI_EMAIL_PUBLIC!=='1' ||
     !/^https:\/\/[a-z0-9]+\.supabase\.co$/.test(url||'') || !/^sb_publishable_[a-zA-Z0-9_-]+$/.test(key||'')) {
  return send(res,503,{error:'Смена почты пока недоступна'});
 }
 const input=req.body||{};
 if (!['start','status'].includes(input.action)) return send(res,400,{error:'Неизвестное действие'});
 const next=typeof input.email==='string'?input.email.trim().toLowerCase():'';
 if (input.action==='start' && !safeEmail(next)) return send(res,400,{error:'Проверь новый адрес почты'});
 const upstream=async (path,options={})=>fetch(url+'/auth/v1/'+path,{
  ...options, headers:{apikey:key,Authorization:'Bearer '+token,'Content-Type':'application/json'},
  signal:AbortSignal.timeout(9000),cache:'no-store',redirect:'error',
 });
 try {
  const who=await upstream('user');
  if (who.status===401 || who.status===403) return expired(res);
  if (!who.ok) throw Error();
  const user=await who.json();
  if (!user.id || user.is_anonymous || !safeEmail(user.email) || !user.email_confirmed_at) return expired(res);
  const old=user.email.toLowerCase();
  const pending=safeEmail(user.new_email)&&user.new_email.toLowerCase()!==old?user.new_email:null;
  if (input.action==='status') return send(res,200,{email:user.email,pendingEmail:pending});
  if (next===old) return send(res,400,{error:'Новый адрес совпадает с текущим'});
  // Supabase consumes the confirmation links to verify the mailboxes, but an
  // unexchangeable PKCE challenge avoids exposing any login session to the browser.
  const challenge=createHash('sha256').update(randomBytes(32).toString('base64url')).digest('base64url');
  const r=await upstream('user?redirect_to='+encodeURIComponent(REDIRECT),{
   method:'PUT',body:JSON.stringify({email:next,code_challenge:challenge,code_challenge_method:'s256'}),
  });
  if (r.status===429) return send(res,429,{error:'Подожди немного перед повторной отправкой'});
  if (r.status===401) return expired(res);
  if (r.status===400 || r.status===422 || r.status===409) {
   return send(res,400,{error:'Не удалось запросить смену. Проверь новый адрес и попробуй позже'});
  }
  if (!r.ok) throw Error();
  const result=await r.json();
  // Never report sends or confirm a different account/email when the
  // provider returns an unexpected response or wrong configuration.
  if (result.id!==user.id || result.email?.toLowerCase()!==old || result.new_email?.toLowerCase()!==next) {
   throw Error();
  }
  return send(res,200,{ok:true,pendingEmail:next});
 } catch {
  return send(res,502,{error:'Не получилось подтвердить запрос на смену почты. Попробуй позже'});
 }
}
