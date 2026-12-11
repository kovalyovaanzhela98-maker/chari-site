(() => {
 'use strict';
 const q = id => document.getElementById(id);
 const form = q('emailForm');
 if (!form) return;
 const email = q('accountEmail'), code = q('ca-code'), submit = q('sendCode');
 // Use the eight-digit code sent by CHARI's email provider.
 code.maxLength = 8; code.pattern = '[0-9]{8}'; code.placeholder = '8 цифр';
 const message = q('accountMessage'), resend = q('ca-login-resend'), reset = q('ca-login-reset');
 const intro = q('ca-login-intro'), session = q('ca-account-session'), exit = q('ca-logout');
 const testLink = new URLSearchParams(location.search).get('account-test') === '1';
 let publicLogin=false, accepted=false, notice, agree;
 let address = '', stage = 'email', busy = false, retryAt = 0, timer;
 function tell(value) { message.textContent = value; message.hidden = !value; }
 function setBusy(value) { busy = value; submit.disabled = value; reset.disabled = value; tick(); }
 function tick() {
  const wait = Math.max(0, Math.ceil((retryAt - Date.now()) / 1000));
  resend.disabled = busy || wait > 0;
  resend.textContent = wait ? `Повтор через ${wait} с` : 'Отправить ещё раз';
 }
 function showEmail(focus = false) {
  stage = 'email'; clearInterval(timer); form.hidden = false; session.hidden = true;
  intro.hidden = false;
  q('ca-login-identity').hidden = false; email.disabled = false;
  email.removeAttribute('aria-invalid'); email.value = address;
  q('ca-login-code').hidden = q('ca-code-actions').hidden = true; code.disabled = true; code.value = '';
  submit.textContent = 'Получить код'; if(notice)notice.hidden=false; if(agree)agree.checked=false;accepted=false;tell('');
  if (focus) email.focus();
 }
 function showSession(value) {
  stage = 'session'; clearInterval(timer); form.hidden = intro.hidden = true; session.hidden = false;
  q('ca-account-email').textContent = value; q('ca-session-message').hidden = true;
 }
 async function call(action, input = {}) {
  const res = await fetch('/api/account-email', {
   method: 'POST', credentials: 'same-origin', cache: 'no-store', headers: {'Content-Type': 'application/json',...(testLink?{'X-Chari-Account-Test':'1'}:{})},
   body: JSON.stringify({action,...input})
  });
  const result = await res.json();
  if (!res.ok) throw new Error(result.error || 'Не получилось, попробуй ещё раз');
  return result;
 }
 async function send() {
  setBusy(true); tell('');
  try {
   await call('send', {email:address, ...(accepted?{notice:'chari-account-v1'}:{})});
   stage = 'code'; retryAt = Date.now()+60000; clearInterval(timer); timer = setInterval(tick, 1000);
   q('ca-login-identity').hidden = true; email.disabled = true; if(notice)notice.hidden=true;
   q('ca-login-code').hidden = q('ca-code-actions').hidden = false;
   code.disabled = false; code.value = ''; code.removeAttribute('aria-invalid');
   submit.textContent = 'Войти'; tell(`Код отправлен на ${address}. Если письма нет, проверь «Спам»`); code.focus();
  } catch(e) {tell(e instanceof SyntaxError || e instanceof TypeError ? 'Нет связи с кабинетом. Попробуй чуть позже' : e.message);}
  finally {setBusy(false);}
 }
 reset.addEventListener('click', () => showEmail(true));
 resend.addEventListener('click', () => {if (!busy && Date.now() >= retryAt) void send();});
 email.addEventListener('input', () => email.removeAttribute('aria-invalid'));
 code.addEventListener('input', () => {code.value=code.value.replace(/\D/g,'');code.removeAttribute('aria-invalid');});
 form.addEventListener('submit', async event => {
  event.preventDefault(); if(busy)return;
  if(stage==='email'){
   email.value=email.value.trim();
   if(!email.validity.valid || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.value)){
    email.setAttribute('aria-invalid','true');tell('Проверь адрес почты');email.focus();return;
   }
   if(publicLogin&&!agree?.checked){tell('Подтверди, что согласна или согласен использовать почту для входа');agree?.focus();return;}
   accepted=Boolean(agree?.checked);address=email.value; await send();return;
  }
  if(stage!=='code')return;
  if(!/^\d{8}$/.test(code.value)){code.setAttribute('aria-invalid','true');tell('Введи восемь цифр из письма');code.focus();return;}
  setBusy(true);
  try{const user=await call('verify',{email:address,code:code.value});code.value='';showSession(user.email);exit.focus();}
  catch(e){code.setAttribute('aria-invalid','true');tell(e instanceof SyntaxError || e instanceof TypeError?'Нет связи с кабинетом. Попробуй чуть позже':e.message);code.focus();}
  finally{setBusy(false);}
 });
 exit.addEventListener('click',async()=>{
  exit.disabled=true;
  try {await call('logout');address='';showEmail(true);}
  catch{const s=q('ca-session-message');s.textContent='Не удалось выйти. Попробуй ещё раз';s.hidden=false;}
  finally{exit.disabled=false;}
 });
 function addNotice(){
  if(notice)return;
  notice=document.createElement('label');
  notice.className='ca-email-notice';
  agree=document.createElement('input');agree.type='checkbox';
  const copy=document.createElement('span'),more=document.createElement('a');
  more.href='/policy/#account-data';more.target='_blank';more.rel='noopener';
  more.textContent='Как обрабатываются данные';
  copy.append('Согласен на использование почты для аккаунта и отправки кода. ',more);
  notice.append(agree,copy);form.insertBefore(notice,submit);
 }
 async function loadSession() {
  if(location.hash!=='#account'||stage!=='email'||busy)return;
  const notice=q('ca-opening-note');
  try {
   const u=await call('session');
   if(location.hash!=='#account'||stage!=='email'||busy)return;
   notice.hidden=true;
   publicLogin=u.publicLogin===true;
   if(publicLogin)addNotice();
   if(u.email)showSession(u.email);
   else {
    if(testLink&&!publicLogin)intro.textContent='Тестовый вход для владельца CHARI. Введи почту, чтобы получить код';
    form.hidden=false;
   }
  }catch{
   if(location.hash!=='#account'||stage!=='email'||busy)return;
   notice.textContent='Вход по почте пока закрыт. Откроем его после запуска кабинета';
   notice.hidden=false;
  }
 }
 window.addEventListener('hashchange',loadSession); void loadSession();
})();
