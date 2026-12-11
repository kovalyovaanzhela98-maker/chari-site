const TABLE = 'chari_delivery_book';
const UUID = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/;
const MAX = 12;
const clean = (s,max) => typeof s === 'string' && !/[\u0000-\u001f\u007f]/.test(s) && s.trim().length <= max ? s.trim() : null;
function book(input) {
 if (!Array.isArray(input.addresses) || input.addresses.length > MAX) return null;
 const ids=new Set(), addresses=[];
 for (const a of input.addresses) {
  if (!a || typeof a.id !== 'string' || !UUID.test(a.id) || ids.has(a.id)) return null;
  const label=clean(a.label,48), city=clean(a.city,100), address=clean(a.address,220);
  if (!label || !city || !address || !['belpost','europost'].includes(a.method)) return null;
  ids.add(a.id); addresses.push({id:a.id,label,city,address,method:a.method});
 }
 const primary_id = input.primary_id;
 if (addresses.length ? !ids.has(primary_id) : primary_id !== null) return null;
 return {addresses,primary_id};
}
const reply=(res,code,data)=>res.status(code).json(data);
export default async function handler(req,res) {
 res.setHeader('Cache-Control','private, no-store');
 if (req.method !== 'POST') return reply(res,405,{error:'Метод не поддерживается'});
 let origin; try{origin=new URL(req.headers.origin);}catch{}
 if (!origin || origin.protocol!=='https:' || origin.host!==req.headers.host ||
     !String(req.headers['content-type']||'').toLowerCase().startsWith('application/json'))
  return reply(res,403,{error:'Запрос не с сайта CHARI'});
 const token=String(req.headers.cookie||'').split(';').map(s=>s.trim()).find(s=>s.startsWith('__Host-chari_session='))?.slice('__Host-chari_session='.length);
 if(!token || !/^[\w.\-]{20,3000}$/.test(token))return reply(res,401,{error:'Войди заново, чтобы увидеть адреса'});
 const url=process.env.CHARI_SUPABASE_URL, key=process.env.CHARI_SUPABASE_PUBLISHABLE_KEY;
 if(!/^https:\/\/[a-z0-9]+\.supabase\.co$/.test(url||'') || !/^sb_publishable_[a-zA-Z0-9_-]+$/.test(key||''))return reply(res,503,{error:'Адреса пока недоступны'});
 const input=req.body||{};
 if(!['list','save','orders'].includes(input.action))return reply(res,400,{error:'Неизвестное действие'});
 const save=input.action==='save', proposed=save?book(input):null;
 if(save && (!proposed || !Number.isSafeInteger(input.revision) || input.revision<0 || input.revision>=2147483646))return reply(res,400,{error:'Проверь данные адреса'});
 const common={apikey:key,Authorization:'Bearer '+token,'Content-Type':'application/json'};
 const fields='select=addresses,primary_id,revision';
 const service=(path,init={})=>fetch(url+path,{...init,headers:{...common,...init.headers},cache:'no-store',signal:AbortSignal.timeout(9000)});
 const unauthorized=()=>reply(res,401,{error:'Войди заново, чтобы увидеть адреса'});
 try{
  const owner=await service('/auth/v1/user');
  if(owner.status===401||owner.status===403)return unauthorized();
  if(!owner.ok)throw Error();
  const id=(await owner.json()).id;
  if(typeof id!=='string'||!UUID.test(id))return unauthorized();
  if(input.action==='orders'){
   const response=await service('/rest/v1/chari_account_orders?select=id,title,status,placed_at,order_number,delivery_method,delivery_label,total_byn&user_id=eq.'+id+'&order=placed_at.desc,id.asc&limit=1000');
   if(response.status===401)return unauthorized();
   if(!response.ok)throw Error();
   return reply(res,200,{orders:await response.json()});
  }
  const target='/rest/v1/'+TABLE;
  const scope='&user_id=eq.'+id;
  let result;
  if(!save)result=await service(target+'?'+fields+scope+'&limit=1');
  else if(input.revision===0)result=await service(target+'?on_conflict=user_id&'+fields,{
   method:'POST',headers:{Prefer:'resolution=ignore-duplicates,return=representation'},
   body:JSON.stringify({...proposed,revision:1,user_id:id})
  });
  else result=await service(target+'?'+fields+scope+'&revision=eq.'+input.revision,{
   method:'PATCH',headers:{Prefer:'return=representation'},
   body:JSON.stringify({...proposed,revision:input.revision+1})
  });
  if(result.status===401)return unauthorized();
  if(!result.ok)throw Error();
  const rows=await result.json(), current=rows[0];
  if(save&&!current)return reply(res,409,{error:'Адреса изменились в другой вкладке. Загрузи список заново'});
  if(!current)return reply(res,200,{addresses:[],primary_id:null,revision:0});
  const cleaned=book(current);
  if(!cleaned)throw Error();
  return reply(res,200,{...cleaned,revision:current.revision});
 }catch{return reply(res,502,{error:input.action==='orders'?'Не удалось загрузить заказы':'Не удалось загрузить или сохранить адреса. Попробуй ещё раз'});}
}
