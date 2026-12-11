import { createHash, timingSafeEqual } from 'node:crypto';

const COOKIE='__Host-chari_session';
const safeEmail = email => typeof email==='string' && email.length<=254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
const send = (res,status,value) => res.status(status).json(value);
const cookie = (value,age) => `${COOKIE}=${value}; Path=/; Max-Age=${age}; HttpOnly; Secure; SameSite=Lax`;

export default async function handler(req,res) {
 res.setHeader('Cache-Control','no-store, private');
 if(req.method!=='POST')return send(res,405,{error:'Метод не поддерживается'});
 const expectedHost = req.headers.host;
 let requestOrigin;
 try {requestOrigin=new URL(req.headers.origin);}catch{}
 if (!requestOrigin || requestOrigin.host!==expectedHost || requestOrigin.protocol!=='https:' ||
     !String(req.headers['content-type']||'').toLowerCase().startsWith('application/json')) {
  return send(res,403,{error:'Запрос не с сайта CHARI'});
 }
 const url=process.env.CHARI_SUPABASE_URL, key=process.env.CHARI_SUPABASE_PUBLISHABLE_KEY;
 const live = process.env.CHARI_EMAIL_PUBLIC === '1' && process.env.VERCEL_ENV === 'production';
 const pilot = process.env.CHARI_EMAIL_PILOT?.trim().toLowerCase();
 const pilotHash = process.env.CHARI_EMAIL_PILOT_SHA256 || '';
 const privateLive = process.env.VERCEL_ENV === 'production' && /^[a-f0-9]{64}$/.test(pilotHash) && req.headers['x-chari-account-test'] === '1';
 const preview = process.env.VERCEL_ENV === 'preview' && safeEmail(pilot);
 const allowedPilot = address => privateLive
  ? timingSafeEqual(createHash('sha256').update(address).digest(),Buffer.from(pilotHash,'hex'))
  : preview && address===pilot;
 if(!/^https:\/\/[a-z0-9]+\.supabase\.co$/.test(url||'') || !/^sb_publishable_[a-zA-Z0-9_-]+$/.test(key||'')){
  return send(res,503,{error:'Вход пока не подключён'});
 }
 if(!live && !preview && !privateLive)return send(res,503,{error:'Вход пока не подключён'});
 const {action,email:input,code,notice}=req.body||{};
 const email=typeof input==='string'?input.trim().toLowerCase():'';
 const token=String(req.headers.cookie||'').split(';').map(s=>s.trim()).find(s=>s.startsWith(COOKIE+'='))?.slice(COOKIE.length+1);
 if(action==='logout'){res.setHeader('Set-Cookie',cookie('',0));return send(res,200,{ok:true});}
 if((action==='send'||action==='verify')&&!safeEmail(email))return send(res,400,{error:'Проверь адрес почты'});
 if((action==='send'||action==='verify')&&!live&&!allowedPilot(email))return send(res,403,{error:'В тестовом режиме доступна только почта владельца'});
 if(action==='verify'&&(typeof code!=='string'||!/^\d{8}$/.test(code)))return send(res,400,{error:'Введи восемь цифр из письма'});
 const upstream=async(path,body,access)=>{
  const headers={apikey:key,'Content-Type':'application/json'};
  if(access)headers.Authorization='Bearer '+access;
  return fetch(url+'/auth/v1/'+path,{method:body?'POST':'GET',headers,body:body?JSON.stringify(body):undefined,signal:AbortSignal.timeout(10000),cache:'no-store'});
 };
 try {
  if(action==='session'){
   if(!token || !/^[\w.\-]{20,3000}$/.test(token))return send(res,200,{email:null,publicLogin:live});
   const r=await upstream('user',null,token);
   if(!r.ok){res.setHeader('Set-Cookie',cookie('',0));return send(res,200,{email:null,publicLogin:live});}
   const data=await r.json();return send(res,200,{email:safeEmail(data.email)&&(live||allowedPilot(data.email))?data.email:null,publicLogin:live});
  }
  if(action==='send'){
   if(live && notice!=='chari-account-v1')return send(res,400,{error:'Перед запросом кода прочитай условия использования почты'});
   const payload={email,create_user:live};
   if(live)payload.data={account_notice:'chari-account-v1'}; // The pilot is limited to the already created test account.
   const r=await upstream('otp',payload);
   if(r.status===429)return send(res,429,{error:'Слишком много запросов. Подожди немного и попробуй снова'});
   if(!r.ok)return send(res,502,{error:'Письмо пока не удалось отправить. Попробуй позже'});
   return send(res,200,{ok:true});
  }
  if(action==='verify'){
   const r=await upstream('verify',{email,token:code,type:'email'});
   if(r.status===429)return send(res,429,{error:'Слишком много попыток. Попробуй позже'});
   if(!r.ok)return send(res,r.status>=500?502:400,{error:r.status>=500?'Не удалось проверить код. Попробуй позже':'Код неверный или устарел. Запроси новый'});
   const data=await r.json();
   if(data.user?.email!==email || !/^[\w.\-]{20,3000}$/.test(data.access_token||''))return send(res,502,{error:'Не удалось начать сеанс'});
   const age=Math.min(3600,Math.floor(Number(data.expires_in)));
   if(!Number.isSafeInteger(age)||age<1)return send(res,502,{error:'Не удалось начать сеанс'});
   res.setHeader('Set-Cookie',cookie(data.access_token,age));
   return send(res,200,{email:data.user.email});
  }
  return send(res,400,{error:'Неизвестное действие'});
 }catch{return send(res,502,{error:'Сервис входа временно недоступен'});}
}
