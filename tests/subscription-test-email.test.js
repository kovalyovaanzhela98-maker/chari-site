import test from 'node:test';
import assert from 'node:assert/strict';
import {makeHandler} from '../api/subscription-test-email.js';

const env = {VERCEL_ENV:'production',CHARI_EMAIL_PUBLIC:'1',CHARI_CHECKOUT_TEST_EMAIL:'1',RESEND_API_KEY:'fake-resend',
 CHARI_CHECKOUT_EMAIL_FROM:'CHARI MAIL CLUB <mail@chari.by>',CHARI_SUPABASE_URL:'https://mock.supabase.co',
 CHARI_SUPABASE_PUBLISHABLE_KEY:'sb_publishable_fake',KV_REST_API_URL:'https://mock.redis.invalid',KV_REST_API_TOKEN:'fake-kv'};
const user = {id:'12345678-1234-1234-1234-1234567890ab',email:'verified@example.invalid',email_confirmed_at:'2026-12-01'};
const body = {outcome:'success',cart:['p1','club01']};
const req = {method:'POST',headers:{origin:'https://chari.by',host:'chari.by','content-type':'application/json','sec-fetch-site':'same-origin'},body};
const json = (o,status=200) => Response.json(o,{status});
function stub(options={}) {
 const calls = [];
 const fetcher = async (url, opts) => {
  const dst = String(url); calls.push([dst,opts]);
  if (dst === 'https://mock.supabase.co/auth/v1/user') return json(options.user || user, options.authStatus || 200);
  if (dst === 'https://mock.redis.invalid/pipeline') return json([{result:options.grant || 'reserved'}]);
  if (dst === 'https://api.resend.com/emails') return json({id:'simulated-provider-id'}, options.mailStatus || 200);
  throw Error('Unexpected mocked route');
 };
 const handler = makeHandler({fetcher,session:async()=>options.guest?null:{access:'fake'},env:options.env||env,
  now:()=>new Date('2026-12-12T10:00:00Z')});
 return {calls, run:async (request=req) => {
  const out = {};
  await handler(request,{setHeader(){},status(code){out.code=code;return this;},json(data){out.status=data.status;}});
  return out;
 }};
}
test('verified subscription by itself or alongside products: fixed sender, verified account email, clearly test-only content',async()=>{
 for(const cart of [['club01'],['p1','club01']]){
  const h=stub(); assert.deepEqual(await h.run({...req,body:{...body,cart}}),{code:200,status:'accepted'});
  assert.equal(h.calls.length,3);
  const payload=JSON.parse(h.calls[2][1].body);
  assert.deepEqual(payload.to,[user.email]); assert.equal(payload.from,env.CHARI_CHECKOUT_EMAIL_FROM);
  assert.match(payload.subject,/Тестовое письмо/); assert.match(payload.html,/Подписка не активирована/);
  assert.match(payload.text,/Деньги не списаны/); assert.match(payload.html,/chari-subscription-test-banner-v1.png/);
  assert.match(h.calls[2][1].headers['Idempotency-Key'],/^chari-checkout-test\/2026-12-12\/[a-f0-9]{64}$/);
 }
});
test('decline, product-only, duplicate SKU never reach services',async()=>{
 for(const input of [{...body,outcome:'declined'},{...body,cart:['p1']},{...body,cart:['club01','club01']}]){
  const h=stub(); assert.equal((await h.run({...req,body:input})).status,'skipped'); assert.equal(h.calls.length,0);
 }
});
test('rejects request-supplied recipient and cross-origin requests',async()=>{
 const h=stub(); assert.equal((await h.run({...req,body:{...body,email:'spoof@example.invalid'}})).code,400);
 assert.equal((await h.run({...req,headers:{...req.headers,origin:'https://example.invalid'}})).code,403);
 assert.equal((await h.run({...req,method:'GET'})).code,405); assert.equal(h.calls.length,0);
});
test('missing configuration and guest short circuit; unconfirmed email never reaches Redis or Resend',async()=>{
 const disabled=stub({env:{...env,RESEND_API_KEY:undefined}});
 assert.equal((await disabled.run()).status,'disabled'); assert.equal(disabled.calls.length,0);
 const guest=stub({guest:true}); assert.equal((await guest.run()).status,'sign_in'); assert.equal(guest.calls.length,0);
 const unconfirmed=stub({user:{...user,email_confirmed_at:null}}); assert.equal((await unconfirmed.run()).status,'sign_in'); assert.equal(unconfirmed.calls.length,1);
});
test('atomic reservation duplicates and global caps are not mailed; provider errors are not marked sent',async()=>{
 for(const grant of ['duplicate','limited']){
  const h=stub({grant}); assert.deepEqual(await h.run(),{code:429,status:grant}); assert.equal(h.calls.length,2);
 }
 const h=stub({mailStatus:503}); assert.deepEqual(await h.run(),{code:502,status:'unavailable'});
});
