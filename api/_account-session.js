import {createCipheriv,createDecipheriv,createHash,randomBytes} from 'node:crypto';
import {setTimeout as delay} from 'node:timers/promises';

const ACCESS='__Host-chari_session', REMEMBER='__Host-chari_remember';
const WEEK=7*24*60*60, LOCK_SECONDS=20, REFRESH_EARLY=35;
const SID=/^[A-Za-z0-9_-]{43}$/;
const accessValid=token=>typeof token==='string' && /^[\w.-]{20,3000}$/.test(token);
const refreshValid=token=>typeof token==='string' && /^[\w.-]{8,2048}$/.test(token);
const now=()=>Math.floor(Date.now()/1000);
const cookie=(name,value,age)=>`${name}=${value}; Path=/; Max-Age=${age}; HttpOnly; Secure; SameSite=Lax`;
const readCookie=(req,name)=>String(req.headers.cookie||'').split(';').map(s=>s.trim()).find(s=>s.startsWith(name+'='))?.slice(name.length+1);
const clearCookies=()=>[cookie(ACCESS,'',0),cookie(REMEMBER,'',0)];
const keyFor=sid=>'chari:account-session:v1:'+createHash('sha256').update(sid).digest('hex');
const secretFor=sid=>createHash('sha256').update('CHARI account session encryption v1:').update(sid).digest();
const redisSettings=()=>[process.env.KV_REST_API_URL||process.env.UPSTASH_REDIS_REST_URL,process.env.KV_REST_API_TOKEN||process.env.UPSTASH_REDIS_REST_TOKEN];
const persistence=()=>process.env.VERCEL_ENV==='production'&&process.env.CHARI_EMAIL_PUBLIC==='1'&&redisSettings().every(Boolean);

function encrypt(sid,record){
 const iv=randomBytes(12);
 const cipher=createCipheriv('aes-256-gcm',secretFor(sid),iv);
 cipher.setAAD(Buffer.from(keyFor(sid)));
 const data=Buffer.concat([cipher.update(JSON.stringify(record),'utf8'),cipher.final()]);
 return Buffer.concat([iv,cipher.getAuthTag(),data]).toString('base64url');
}
function decrypt(sid,ciphertext){
 if(typeof ciphertext!=='string'||ciphertext.length>10000)throw Error('session_record');
 const bytes=Buffer.from(ciphertext,'base64url');
 const cipher=createDecipheriv('aes-256-gcm',secretFor(sid),bytes.subarray(0,12));
 cipher.setAAD(Buffer.from(keyFor(sid)));cipher.setAuthTag(bytes.subarray(12,28));
 const record=JSON.parse(Buffer.concat([cipher.update(bytes.subarray(28)),cipher.final()]).toString('utf8'));
 if (!accessValid(record.access)||!refreshValid(record.refresh)||typeof record.uid!=='string'||
     !Number.isSafeInteger(record.until)||!Number.isSafeInteger(record.exp))throw Error('session_record');
 return record;
}
async function redis(...command){
 const [url,token]=redisSettings();
 if(!url||!token)throw Error('session_store');
 const endpoint=new URL(url);
 if(endpoint.protocol!=='https:'||endpoint.username||endpoint.password||endpoint.search||endpoint.hash)throw Error('session_store');
 const r=await fetch(new URL('pipeline',endpoint.href.replace(/\/?$/,'/')),{
  method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},
  body:JSON.stringify([command]),cache:'no-store',redirect:'error',signal:AbortSignal.timeout(2500),
 });
 if(!r.ok)throw Error('session_store');
 const rows=await r.json();
 if (!rows[0]||rows[0].error)throw Error('session_store');
 return rows[0].result;
}
function makeRecord(data,until,uid){
 const access=data.access_token,refresh=data.refresh_token;
 const age=Math.min(3600,Math.floor(Number(data.expires_in)));
 if(!accessValid(access)||!refreshValid(refresh)||!Number.isSafeInteger(age)||age<1||
    typeof data.user?.id!=='string'|| data.user.id!==uid)throw Error('session_provider');
 const exp=Math.min(now()+age,until);
 return {access,refresh,exp,until,uid};
}
async function auth(path,body,access){
 const url=process.env.CHARI_SUPABASE_URL, key=process.env.CHARI_SUPABASE_PUBLISHABLE_KEY;
 if(!/^https:\/\/[a-z0-9]+\.supabase\.co$/.test(url||'')||!/^sb_publishable_[a-zA-Z0-9_-]+$/.test(key||'')) throw Error('session_service');
 return fetch(url+'/auth/v1/'+path,{
  method:'POST',headers:{apikey:key,'Content-Type':'application/json',...(access?{Authorization:'Bearer '+access}:{})},
  body:JSON.stringify(body),cache:'no-store',redirect:'error',signal:AbortSignal.timeout(9500),
 });
}
const SET_IF_LOCKED="if redis.call('GET',KEYS[2]) == ARGV[1] and redis.call('GET',KEYS[1]) == ARGV[2] then return redis.call('SET',KEYS[1],ARGV[3],'EX',ARGV[4]) end return false";
const DEL_IF_CURRENT="if redis.call('GET',KEYS[1]) == ARGV[1] then return redis.call('DEL',KEYS[1]) end return 0";

export async function beginSession(req,res,data,remember=true){
 const age=Math.min(3600,Math.floor(Number(data.expires_in)));
 if (!accessValid(data.access_token)||!Number.isSafeInteger(age)||age<1)throw Error('session_provider');
 if (persistence()&&remember) {
  const sid=randomBytes(32).toString('base64url');
  const until=now()+WEEK;
  try {
   const record=makeRecord(data,until,data.user?.id);
   if(await redis('SET',keyFor(sid),encrypt(sid,record),'EX',WEEK,'NX')!=='OK')throw Error('session_store');
   const prior=readCookie(req,REMEMBER);
   if (SID.test(prior||'')) await redis('DEL',keyFor(prior)).catch(()=>{});
   res.setHeader('Set-Cookie',[cookie(ACCESS,'',0),cookie(REMEMBER,sid,WEEK)]);
   return true;
  }catch{/* Keep existing email login usable during a temporary storage issue. */}
 }
 res.setHeader('Set-Cookie',[cookie(ACCESS,data.access_token,age),cookie(REMEMBER,'',0)]);
 return false;
}

export async function resolveSession(req){
 const sid=readCookie(req,REMEMBER);
 if(!sid){
  const access=readCookie(req,ACCESS);
  return accessValid(access)?{access,sid:null}:null;
 }
 if(!SID.test(sid)||!persistence())return null;
 const key=keyFor(sid),lockKey=key+':refresh';
 for(let i=0;i<11;i++){
  const encrypted=await redis('GET',key);
  if(!encrypted)return null;
  const record=decrypt(sid,encrypted);
  if(record.until<=now())return null;
  if(record.exp-now()>REFRESH_EARLY || record.until-now()<=REFRESH_EARLY){
   return record.exp>now()?{access:record.access,sid}:null;
  }
  const lock=randomBytes(18).toString('base64url');
  if(await redis('SET',lockKey,lock,'EX',LOCK_SECONDS,'NX')!=='OK'){
   if(record.exp-now()>10)return {access:record.access,sid};
   await delay(120+20*i);continue;
  }
  try{
   const freshCipher=await redis('GET',key);
   if(!freshCipher)return null;
   const fresh=decrypt(sid,freshCipher);
   if(fresh.until<=now())return null;
   if(fresh.exp-now()>REFRESH_EARLY)return {access:fresh.access,sid};
   const response=await auth('token?grant_type=refresh_token',{refresh_token:fresh.refresh});
   if(!response.ok){
    if([400,401,403].includes(response.status)){
     const failure=await response.json().catch(()=>({}));
     if(['refresh_token_not_found','refresh_token_already_used','session_not_found','session_expired','user_not_found','user_banned','invalid_grant'].includes(failure.error_code||failure.code||failure.error)){
      await redis('EVAL',DEL_IF_CURRENT,1,key,freshCipher);return null;
     }
    }
    if(fresh.exp-now()>8)return {access:fresh.access,sid};
    throw Error('session_refresh_unavailable');
   }
   const rotated=makeRecord(await response.json(),fresh.until,fresh.uid), remaining=rotated.until-now();
   if(remaining<=0)return null;
   const wrote=await redis('EVAL',SET_IF_LOCKED,2,key,lockKey,lock,freshCipher,encrypt(sid,rotated),remaining);
   if(wrote==='OK')return {access:rotated.access,sid};
   // Logout or another request may have removed or advanced the record.
  }finally{await redis('EVAL',DEL_IF_CURRENT,1,lockKey,lock).catch(()=>{})}
 }
 throw Error('session_refresh_in_progress');
}

export async function endSession(req,res){
 const sid=readCookie(req,REMEMBER);
 let access=readCookie(req,ACCESS), revoked=true;
 res.setHeader('Set-Cookie',clearCookies());
 if(SID.test(sid||'')&&persistence()){
  const key=keyFor(sid);
  const old=await redis('GET',key).catch(()=>null);
  // Delete before best-effort upstream revocation. An in-flight rotation checks
  // both the lock and prior value atomically and cannot recreate this record.
  try {await redis('DEL',key);}catch{revoked=false;}
  if(old){try{access=decrypt(sid,old).access;}catch{}}
 }
 if(accessValid(access))await auth('logout?scope=local',{},access).catch(()=>{});
 return revoked;
}

export function forgetSessionCookies(req,res){
 // Only legacy cookies get cleared on a missing/invalid session read. The
 // remembered cookie can be replaced by login in another tab while a session
 // request is in flight; never let a stale request clear that newer login.
 if(!readCookie(req,REMEMBER))res.setHeader('Set-Cookie',cookie(ACCESS,'',0));
}
