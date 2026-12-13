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
 let publicLogin=false, accepted=false, notice, agree, remember;
 let address = '', stage = 'email', busy = false, retryAt = 0, timer;
 const consentWarning = 'Подтверди, что согласна или согласен использовать почту для входа';
 function tell(value, failed=false) { message.textContent = value; message.hidden = !value; message.toggleAttribute('data-form-error',failed); }
 function setBusy(value) { busy = value; submit.disabled = value; reset.disabled = value; tick(); }
 function tick() {
  const wait = Math.max(0, Math.ceil((retryAt - Date.now()) / 1000));
  resend.disabled = busy || wait > 0;
  resend.textContent = wait ? `Повтор через ${wait} с` : 'Отправить ещё раз';
 }
 function showEmail(focus = false) {
  dashboard.close(); stage = 'email'; clearInterval(timer); form.hidden = false; session.hidden = true;
  intro.hidden = !(testLink && !publicLogin);
  q('ca-login-identity').hidden = false; email.disabled = false;
  email.removeAttribute('aria-invalid'); email.value = address;
  q('ca-login-code').hidden = q('ca-code-actions').hidden = true; code.disabled = true; code.value = '';
  submit.textContent = 'Получить код'; if(notice)notice.hidden=false; if(agree)agree.checked=false;accepted=false;tell('');
  if (focus) email.focus();
 }
 function showSession(value) {
  stage = 'session'; clearInterval(timer); form.hidden = intro.hidden = true; session.hidden = false;
  q('ca-account-email').textContent = value; q('ca-session-message').hidden = true; dashboard.open();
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
  } catch(e) {tell(e instanceof SyntaxError || e instanceof TypeError ? 'Нет связи с кабинетом. Попробуй чуть позже' : e.message,true);}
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
    email.setAttribute('aria-invalid','true');tell('Проверь адрес почты',true);email.focus();return;
   }
   if(publicLogin&&!agree?.checked){tell(consentWarning,true);agree?.focus();return;}
   accepted=Boolean(agree?.checked);address=email.value; await send();return;
  }
  if(stage!=='code')return;
  if(!/^\d{8}$/.test(code.value)){code.setAttribute('aria-invalid','true');tell('Введи восемь цифр из письма',true);code.focus();return;}
  setBusy(true);
  try{const keep=Boolean(remember?.checked),user=await call('verify',{email:address,code:code.value,remember:keep});code.value='';showSession(user.email);if(keep&&user.remembered===false){const status=q('ca-session-message');status.textContent='Долгий вход пока недоступен. Этот сеанс будет короче';status.hidden=false;}q('v-account').querySelector('[data-cab-view]:not([hidden])')?.focus();}
  catch(e){code.setAttribute('aria-invalid','true');tell(e instanceof SyntaxError || e instanceof TypeError?'Нет связи с кабинетом. Попробуй чуть позже':e.message,true);code.focus();}
  finally{setBusy(false);}
 });
 exit.addEventListener('click',()=>{
  if(stage==='session'&&!exit.disabled)dashboard.confirmLogout();
 });
 async function performLogout(){
  if(stage!=='session'||exit.disabled)return;
  exit.disabled=true;
  try {const result=await call('logout');address='';showEmail(true);if(result.revoked===false)tell('Ты вышла или вышел в этом браузере. Сервер не подтвердил завершение сеанса',true);}
  catch{const s=q('ca-session-message');s.textContent='Не удалось выйти. Попробуй ещё раз';s.hidden=false;}
  finally{exit.disabled=false;}
 }
 function addNotice(){
  if(notice)return;
  notice=document.createElement('label');
  notice.className='ca-email-notice';
  agree=document.createElement('input');agree.type='checkbox';
  agree.addEventListener('change', () => {
   if(agree.checked && message.textContent === consentWarning) tell('');
  });
  const copy=document.createElement('span'),more=document.createElement('a');
  more.href='/policy/#account-data';more.target='_blank';more.rel='noopener';
  more.textContent='Как обрабатываются данные';
  copy.style.fontSize='clamp(12px, 2.4vw, 14px)';
  copy.append('Согласен на использование почты для аккаунта и\u00a0отправки кода. ',more);
  notice.append(agree,copy);form.insertBefore(notice,submit);
 }

 const rememberOption=document.createElement('label');
 rememberOption.className='ca-email-notice';
 remember=document.createElement('input');remember.type='checkbox';remember.checked=true;remember.id='ca-remember';
 const rememberCopy=document.createElement('span');rememberCopy.textContent='Запомнить вход в этом браузере на 7 дней';
 rememberOption.append(remember,rememberCopy);
 q('ca-login-code').append(rememberOption);
 let sessionChecking=false;
 async function loadSession() {
  if(location.hash!=='#account'||stage!=='email'||busy||sessionChecking)return;
  const view=q('v-account'), notice=q('ca-opening-note');
  sessionChecking=true;
  view.setAttribute('data-account-pending','');
  view.setAttribute('aria-busy','true');
  const stopWait=window.chariPageWait?.begin(()=>location.hash==='#account'&&sessionChecking);
  try {
   const u=await call('session');
   if(location.hash!=='#account'||stage!=='email'||busy)return;
   notice.hidden=true;
   publicLogin=u.publicLogin===true;
   if(publicLogin)addNotice();
   if(u.email)showSession(u.email);
   else {
    if(testLink&&!publicLogin)intro.textContent='Тестовый вход для владельца CHARI. Введи почту, чтобы получить код';
    intro.hidden=!(testLink&&!publicLogin);
    form.hidden=false;
   }
  }catch{
   if(location.hash!=='#account'||stage!=='email'||busy)return;
   intro.hidden=true;
   notice.textContent='Не удалось проверить вход. Обнови страницу или попробуй чуть позже';
   notice.hidden=false;
  }finally{
   sessionChecking=false;
   view.removeAttribute('data-account-pending');
   view.removeAttribute('aria-busy');
   stopWait?.();
  }
 }
 function buildDashboard(){
  const view=q('v-account'), currentEmail=q('ca-account-email'), status=q('ca-session-message');
  const root=document.createElement('div');root.className='cab';
  root.innerHTML=`
   <aside class="cab-side">
    <nav class="cab-menu" aria-label="Разделы личного кабинета">
     <a class="cab-nav" data-cab-tab="profile" href="#account">Электронная почта</a>
     <a class="cab-nav" data-cab-tab="orders" href="?cabinet=orders#account">Заказы</a>
     <a class="cab-nav" data-cab-tab="addresses" href="?cabinet=addresses#account">Адреса доставки</a>
    </nav>
    <div class="cab-sidebar-exit" data-cab-logout></div>
    <div class="cab-profile-status" data-cab-session-status></div>
   </aside>
   <div class="cab-content">
    <section class="cab-profile" data-cab-view="profile" aria-label="Электронная почта" tabindex="-1">
     <div class="cab-email-row">
      <div data-cab-email></div>
      <button type="button" class="cab-link cab-email-edit" aria-expanded="false" aria-controls="cab-email-change">Изменить почту</button>
     </div>
     <form id="cab-email-change" class="cab-address-form" hidden>
      <div><label for="cab-new-email">Новая почта</label><input id="cab-new-email" type="email" placeholder="name@example.com" autocomplete="email" maxlength="254" required></div>
      <div class="cab-form-actions"><button type="submit" class="cab-add" data-ticket="ink">Подтвердить новую почту</button><button type="button" class="cab-link cab-email-cancel">Отмена</button></div>
     </form>
     <p class="cab-message cab-email-message" role="status" hidden></p>
     <button type="button" class="cab-link cab-email-check" hidden>Проверить подтверждение</button>
    </section>
    <section class="cab-orders" data-cab-view="orders" aria-label="Список заказов" tabindex="-1" hidden>
     <div class="cab-order-controls">
      <div class="cab-filters" aria-label="Статус заказа" role="group">
       <button type="button" class="cab-filter" data-filter="all" aria-pressed="true">Все</button>
       <button type="button" class="cab-filter" data-filter="current" aria-pressed="false">Текущие</button>
       <button type="button" class="cab-filter" data-filter="transit" aria-pressed="false">В пути</button>
       <button type="button" class="cab-filter" data-filter="past" aria-pressed="false">Прошлые</button>
       <button type="button" class="cab-filter" data-filter="cancelled" aria-pressed="false">Отменённые</button>
      </div>
      <div class="cab-date-picker">
       <button type="button" class="cab-date-trigger" aria-expanded="false" aria-controls="cab-date-options" aria-label="Сортировка по дате">
        <span>Сортировка по дате</span><svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="m6 9 6 6 6-6" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/></svg>
       </button>
       <div id="cab-date-options" class="cab-date-options" aria-label="Порядок сортировки" role="group" hidden>
        <button type="button" data-sort="all" hidden>Без сортировки</button><button type="button" data-sort="desc">Сначала новые</button><button type="button" data-sort="asc">Сначала старые</button>
       </div>
      </div>
     </div>
     <div class="cab-order-list" aria-live="polite"></div>
    </section>
    <section class="cab-addresses" data-cab-view="addresses" aria-label="Сохранённые адреса" tabindex="-1" hidden>
     <p class="cab-message" role="status" hidden></p>
     <button type="button" class="cab-link cab-reload" hidden>Обновить список</button>
     <div class="cab-address-list" role="radiogroup" aria-label="Основной адрес доставки"></div>
     <button type="button" class="cab-ticket cab-address-add" aria-expanded="false" aria-controls="cab-address-form" hidden>Добавить адрес</button>
     <form id="cab-address-form" class="cab-address-form" hidden>
      <div><label for="cab-label">Как назвать адрес?</label><input id="cab-label" name="label" placeholder="Например, «Мой» или «Подруги»" maxlength="48" autocomplete="off" required></div>
      <div><label for="cab-method">Способ доставки</label><select id="cab-method" name="method"><option value="belpost">Белпочта</option><option value="europost">Европочта</option></select></div>
      <div class="cab-city-picker"><label for="cab-city">Город или населённый пункт</label><input id="cab-city" name="city" maxlength="100" autocomplete="off" inputmode="text" role="combobox" aria-autocomplete="list" aria-expanded="false" aria-controls="cab-city-options" pattern="[^0-9]+" required><ul id="cab-city-options" class="cab-city-options" role="listbox" aria-label="Населённые пункты Беларуси" hidden></ul></div>
      <div><label for="cab-detail">Адрес и индекс</label><input id="cab-detail" name="address" maxlength="220" autocomplete="street-address" required></div>
      <label class="cab-check"><input name="make_primary" type="checkbox"> Сделать основным</label>
      <div class="cab-form-actions"><button type="submit" class="cab-add" data-ticket="ink">Сохранить</button><button type="button" class="cab-link cab-cancel">Отменить</button></div>
     </form>
    </section>
   </div>
   <dialog id="cab-exit-dialog" class="cab-exit-dialog" aria-labelledby="cab-exit-title">
    <form method="dialog">
     <h2 id="cab-exit-title">Вы уверены, что хотите выйти?</h2>
     <div class="cab-exit-actions">
      <button type="submit" class="cab-ticket cab-ticket-muted" value="yes">Да</button>
      <button type="submit" class="cab-ticket" value="no" autofocus>Нет</button>
     </div>
    </form>
   </dialog>`;
  root.querySelector('[data-cab-email]').append(currentEmail);
  root.querySelector('[data-cab-logout]').append(exit);
  root.querySelector('[data-cab-session-status]').append(status);
  exit.classList.remove('ca-plain');exit.classList.add('cab-ticket');
  session.append(root);
  const compactCabinet=matchMedia('(max-width:1024px)');
  const exitSlot=root.querySelector('[data-cab-logout]'), sidebar=exitSlot.parentElement;
  const statusSlot=root.querySelector('[data-cab-session-status]'), contentSlot=root.querySelector('.cab-content');
  function placeCabinetExit(){
   const focused=exit===document.activeElement;
   if(compactCabinet.matches){if(exitSlot.parentElement!==root)contentSlot.after(exitSlot);}
   else if(exitSlot.parentElement!==sidebar)sidebar.insertBefore(exitSlot,statusSlot);
   if(focused)exit.focus({preventScroll:true});
  }
  compactCabinet.addEventListener('change',placeCabinetExit);
  placeCabinetExit();
  const el=k=>root.querySelector(k), list=el('.cab-address-list'), info=el('.cab-addresses > .cab-message'), reload=el('.cab-reload'),
    add=el('.cab-address-add'), addressForm=el('#cab-address-form'), field=addressForm.elements, orderList=el('.cab-order-list');
  const closeCityPicker=window.CHARI_CITY_PICKER?.(field.city,el('#cab-city-options'));
  const exitDialog=el('#cab-exit-dialog'), stay=exitDialog.querySelector('[value=no]');
  exitDialog.addEventListener('cancel',e=>{e.preventDefault();exitDialog.close('no');});
  exitDialog.addEventListener('close',()=>{if(exitDialog.returnValue==='yes')void performLogout();});

  const emptyOrders={all:'Заказов пока нет',current:'Текущих заказов пока нет',transit:'Заказов в пути пока нет',past:'Прошлых заказов пока нет',cancelled:'Отменённых заказов пока нет'};
  const orderLabels={current:'Собираем',transit:'В пути',past:'Доставлен',cancelled:'Отменён'};
  const dateFormat=new Intl.DateTimeFormat('ru-BY',{day:'numeric',month:'long',year:'numeric',timeZone:'Europe/Minsk'});
  const priceFormat=new Intl.NumberFormat('ru-BY',{style:'currency',currency:'BYN'});
  const orderDateTrigger=el('.cab-date-trigger'), dateMenu=el('.cab-date-options'), datePicker=el('.cab-date-picker'), dateOptions=[...dateMenu.querySelectorAll('[data-sort]')];
  let orderSort=null,dateChosen=false,activeFilter='all',orderRows=[],orderState='loading',orderController;
  function renderOrders(){
   const direction=orderSort==='asc'?1:-1;
   const orders=orderRows.filter(o=>activeFilter==='all'||o.status===activeFilter||(activeFilter==='current'&&o.status==='transit')).sort((a,b)=>direction*(a.timestamp-b.timestamp));
   orderList.replaceChildren();
   if(orderState!=='ready'){
    orderList.append(node('p',orderState==='loading'?'cab-empty-title cab-orders-empty':'cab-empty-title',orderState==='loading'?'Загружаем заказы…':'Не удалось загрузить заказы'));
    if(orderState==='error'){
     const retry=node('button','cab-link','Повторить');retry.type='button';retry.addEventListener('click',loadOrders);orderList.append(retry);
    }
   }else if(!orders.length){
    orderList.append(node('p','cab-empty-title cab-orders-empty',emptyOrders[activeFilter]));
   }else for(const o of orders){
    const row=node('article','cab-order-row'), details=node('div','cab-order-details'), header=node('p','cab-order-heading'), summary=node('div','cab-order-summary');
    header.append(node('strong','',o.title));
    if(o.number)header.append(node('span','cab-order-number',o.number));
    details.append(header,node('p','cab-order-date',dateFormat.format(o.timestamp)));
    const delivery=[o.method,o.destination].filter(Boolean).join(' · ');
    if(delivery)details.append(node('p','cab-order-delivery',delivery));
    const badge=node('span','cab-order-badge',orderLabels[o.status]);badge.dataset.state=o.status;
    summary.append(badge);
    if(o.amount!==null)summary.append(node('p','cab-order-price',priceFormat.format(o.amount)));
    row.append(details,summary);orderList.append(row);
   }
  }
  for(const button of root.querySelectorAll('[data-filter]'))button.addEventListener('click',()=>{
   activeFilter=button.dataset.filter;
   for(const b of root.querySelectorAll('[data-filter]'))b.setAttribute('aria-pressed',String(b===button));renderOrders();
  });
  function setDateOpen(open,focus){
   dateMenu.hidden=!open;orderDateTrigger.setAttribute('aria-expanded',String(open));
   if(open){
    dateOptions[0].hidden=!dateChosen;
    if(focus){const shown=dateOptions.filter(o=>!o.hidden);(focus==='last'?shown.at(-1):shown.find(o=>o.dataset.sort===(orderSort||'all'))||shown[0]).focus();}
   }else if(focus)orderDateTrigger.focus();
  }
  function showDateLabel(){
   const label=dateChosen?dateOptions.find(o=>o.dataset.sort===(orderSort||'all')).textContent:'Сортировка по дате';
   orderDateTrigger.querySelector('span').textContent=label;
   orderDateTrigger.setAttribute('aria-label',dateChosen?'Сортировка по дате: '+label:label);
   for(const o of dateOptions)o.setAttribute('aria-pressed',String(o.dataset.sort===(orderSort||'all')&&dateChosen));
  }
  orderDateTrigger.addEventListener('click',()=>setDateOpen(dateMenu.hidden,false));
  orderDateTrigger.addEventListener('keydown',e=>{
   if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();setDateOpen(true,e.key==='ArrowUp'?'last':'first');}
   if(e.key==='Escape'&&!dateMenu.hidden){e.preventDefault();setDateOpen(false,true);}
  });
  dateMenu.addEventListener('keydown',e=>{
   const shown=dateOptions.filter(o=>!o.hidden), index=shown.indexOf(document.activeElement);
   if(e.key==='Escape'){e.preventDefault();setDateOpen(false,true);}
   else if(['ArrowDown','ArrowUp','Home','End'].includes(e.key)){
    e.preventDefault();shown[e.key==='Home'?0:e.key==='End'?shown.length-1:(index+(e.key==='ArrowDown'?1:-1)+shown.length)%shown.length].focus();
   }
  });
  for(const o of dateOptions)o.addEventListener('click',()=>{
   dateChosen=true;orderSort=o.dataset.sort==='all'?null:o.dataset.sort;
   showDateLabel();setDateOpen(false,true);renderOrders();
  });
  document.addEventListener('click',e=>{if(!dateMenu.hidden&&!datePicker.contains(e.target))setDateOpen(false,false);});
  datePicker.addEventListener('focusout',e=>{if(e.relatedTarget&&!datePicker.contains(e.relatedTarget))setDateOpen(false,false);});
  async function loadOrders(){
   const start=version;
   orderController?.abort();orderController=new AbortController();
   orderState='loading';renderOrders();
   try{
    const r=await fetch('/api/account-addresses',{method:'POST',credentials:'same-origin',cache:'no-store',signal:orderController.signal,
      headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'orders'})});
    if(!r.ok)throw Error();
    const value=await r.json();if(start!==version)return;
    orderRows=value.orders.map(o=>({
     title:o.title,status:o.status,timestamp:Date.parse(o.placed_at),
     number:o.order_number||(typeof o.id==='string'?'№ '+o.id.slice(0,8).toUpperCase():''),
     method:o.delivery_method==='belpost'?'Белпочта':o.delivery_method==='europost'?'Европочта':'',
     destination:o.delivery_label||'',amount:o.total_byn!=null&&Number.isFinite(Number(o.total_byn))?Number(o.total_byn):null
    })).filter(o=>Object.hasOwn(orderLabels,o.status)&&Number.isFinite(o.timestamp));
    orderState='ready';
   }catch(e){if(start!==version||e.name==='AbortError')return;orderState='error';}
   renderOrders();
  }
  let snapshot=null, version=0, controller, working=false, editing=null;
  function node(tag,className,text){const n=document.createElement(tag);if(className)n.className=className;if(text)n.textContent=text;return n;}
  const mailEdit=el('.cab-email-edit'), mailForm=el('#cab-email-change'), mailField=el('#cab-new-email'),
   mailCancel=el('.cab-email-cancel'), mailCheck=el('.cab-email-check'), mailNotice=el('.cab-email-message'), mailSubmit=mailForm.querySelector('button[type=submit]');
  let mailBusy=false, mailPending=null, mailChangeController;
  function mailMessage(text='',failed=false){mailNotice.textContent=text;mailNotice.hidden=!text;mailNotice.toggleAttribute('data-form-error',failed);}
  function sameMailNotice(){
   const message='Ты уже используешь эту почту.';
   if(window.CHARI_TOAST){mailMessage();window.CHARI_TOAST.show(message,{kind:'notice'});}
   else mailMessage(message,true);
  }
  function showMailForm(open,focus){
   mailForm.hidden=!open;mailEdit.setAttribute('aria-expanded',String(open));
   if(!open)mailForm.reset();
   if(focus)(open?mailField:mailEdit).focus();
  }
  async function changeEmail(action,newEmail){
   if(mailBusy)return;
   const start=version;
   mailChangeController=new AbortController();
   mailBusy=true;mailSubmit.disabled=mailCheck.disabled=mailEdit.disabled=true;
   if(action==='start')mailMessage('Отправляем письмо…');
   if(action==='status'&&mailPending)mailMessage('Проверяем подтверждение…');
   try{
    const response=await fetch('/api/account-email-change',{method:'POST',credentials:'same-origin',cache:'no-store',signal:mailChangeController.signal,
     headers:{'Content-Type':'application/json'},body:JSON.stringify({action,...(newEmail?{email:newEmail}:{})})});
    const result=await response.json();if(start!==version)return;
    if(!response.ok){
     if(response.status===401){mailMessage('Сеанс закончился. Войди снова. Если уже подтвердила смену, используй новую почту.',true);return;}
     if(result.error==='Новый адрес совпадает с текущим'){sameMailNotice();return;}
     throw new Error(result.error||'Не удалось проверить смену почты');
    }
    const updated=result.email&&result.email!==currentEmail.textContent;
    if(result.email){currentEmail.textContent=result.email;address=result.email;}
    if(action==='start')showMailForm(false,false);
    mailPending=result.pendingEmail||null;mailCheck.hidden=!mailPending;
    if(mailPending)mailMessage('Перейди по ссылке в письме на новом адресе. Затем нажми «Проверить подтверждение».');
    else if(updated){mailMessage();window.CHARI_TOAST?.show('Почта обновлена');}
    else if(action==='status')mailMessage();
   }catch(e){if(start===version&&e.name!=='AbortError'&&(action==='start'||mailPending))mailMessage(e instanceof TypeError||e instanceof SyntaxError?'Не удалось связаться с кабинетом. Попробуй ещё раз':e.message,true);}
   finally{if(start===version){mailBusy=false;mailSubmit.disabled=mailCheck.disabled=mailEdit.disabled=false;}}
  }
  mailEdit.addEventListener('click',()=>showMailForm(mailForm.hidden,true));
  mailCancel.addEventListener('click',()=>showMailForm(false,true));
  mailCheck.addEventListener('click',()=>void changeEmail('status'));
  mailForm.addEventListener('submit',e=>{
   e.preventDefault();mailField.value=mailField.value.trim();
   if(!mailField.reportValidity())return;
   if(mailField.value.toLowerCase()===currentEmail.textContent.trim().toLowerCase()){sameMailNotice();return;}
   void changeEmail('start',mailField.value);
  });
  const orderView=orderList.closest('.cab-orders'), orderTools=orderView.querySelector('.cab-order-controls');
  const cabinetContent=root.querySelector('.cab-content');
  function alignAddressLoading(){
   if(!info.classList.contains('cab-address-loading')||info.parentElement.hidden)return;
   const wasHidden=orderView.hidden;
   if(wasHidden){orderView.classList.add('cab-measuring-order-tools');orderView.hidden=false;}
   const tools=orderTools.getBoundingClientRect(), panel=orderView.getBoundingClientRect();
   const offset=tools.bottom-panel.top+parseFloat(getComputedStyle(orderTools).marginBottom);
   if(wasHidden){orderView.hidden=true;orderView.classList.remove('cab-measuring-order-tools');}
   info.style.setProperty('--cab-order-tools-offset',offset+'px');
  }
  const cabinetSize=new ResizeObserver(alignAddressLoading);
  cabinetSize.observe(cabinetContent);
  document.fonts?.ready.then(alignAddressLoading);
  function tellAddress(text='',loading=false,failed=false){
   info.textContent=text;info.hidden=!text;info.toggleAttribute('data-form-error',failed);
   info.classList.toggle('cab-address-loading',loading);
   if(loading)alignAddressLoading();
  }
  function setWorking(value){
   working=value; list.setAttribute('aria-busy',String(value));
   for(const button of list.querySelectorAll('button,input'))button.disabled=value;
   add.disabled=value||!snapshot||snapshot.addresses.length>=12;
   add.hidden=value||!snapshot||!addressForm.hidden;
   reload.disabled=value;
   addressForm.querySelector('button[type=submit]').disabled=value;
  }
  function editor(open,current=null,returnFocus=true){
   closeCityPicker?.();
   editing=current?.id||null;
   addressForm.hidden=!open;add.setAttribute('aria-expanded',String(open));add.hidden=open||working||!snapshot;
   addressForm.reset(); field.label.value=current?.label||'';field.method.value=current?.method||'belpost';
   field.city.value=current?.city||'';field.address.value=current?.address||'';
   field.make_primary.checked=!snapshot?.addresses.length||snapshot.primary_id===current?.id;
   field.make_primary.disabled=!snapshot?.addresses.length||snapshot.primary_id===current?.id;
   if(open){adjust();field.label.focus();}else if(returnFocus&&!add.disabled)add.focus();
  }
  function adjust(){
   const branch=field.method.value==='europost';
   el('label[for=cab-detail]').textContent=branch?'Номер или адрес отделения':'Улица, дом, квартира и индекс';
   field.address.placeholder=branch?'Например, отделение № 12':'Например, ул. Садовая, 12, кв. 4, 220000';
  }
  function renderAddresses(){
   list.replaceChildren();
   if(!snapshot)return;
   if(!snapshot.addresses.length)list.append(node('p','cab-address-empty','Сохранённых адресов пока нет'));
   else for(const a of snapshot.addresses){
    const card=node('div','cab-address-card'), choice=node('label','cab-address-choice'), ctrl=node('input');
    const copy=node('span','cab-address-copy');
    ctrl.type='radio';ctrl.name='cab-main-address';ctrl.checked=a.id===snapshot.primary_id;
    card.classList.toggle('is-primary',ctrl.checked);
    ctrl.addEventListener('change',()=>{if(ctrl.checked)void save(snapshot.addresses,a.id,'Основной адрес изменён',a.id);});
    if(ctrl.checked)choice.append(node('span','cab-badge','Основной'));
    const isEuropost=a.method==='europost';
    const branch=isEuropost?String(a.address||'').trim().match(/^(?:(?:отделение|пункт(?:\s+выдачи)?)\s*)?(?:№\s*|#\s*)?([0-9]{1,6}(?:[/-][0-9]{1,6})?)$/iu)?.[1]:null;
    const locationLine=branch?a.city:[a.city,a.address].filter(Boolean).join(', ');
    const carrierLine=branch?'Европочта, отделение '+branch:(a.method==='belpost'?'Белпочта':'Европочта');
    copy.append(node('strong','',a.label),node('span','',locationLine),node('span','cab-label',carrierLine));
    choice.append(ctrl,copy);card.append(choice);
    const actions=node('div','cab-address-actions'),edit=node('button','cab-ticket','Изменить'),remove=node('button','cab-ticket cab-ticket-muted','Удалить');
    edit.type=remove.type='button';edit.setAttribute('aria-label','Изменить адрес «'+a.label+'»');remove.setAttribute('aria-label','Удалить адрес «'+a.label+'»');edit.addEventListener('click',()=>editor(true,a));
    remove.addEventListener('click',()=>{
     if(!window.confirm('Удалить этот адрес из аккаунта?'))return;
     const remaining=snapshot.addresses.filter(item=>item.id!==a.id);
     const selected=a.id===snapshot.primary_id?(remaining[0]?.id||null):snapshot.primary_id;
     void save(remaining,selected,'Адрес удалён',selected);
    });
    actions.append(edit,remove);card.append(actions);card.dataset.address=a.id;list.append(card);
   }
   setWorking(working);
  }
  async function transmit(data){
   controller=new AbortController();
   const res=await fetch('/api/account-addresses',{method:'POST',credentials:'same-origin',cache:'no-store',signal:controller.signal,
    headers:{'Content-Type':'application/json'},body:JSON.stringify(data)});
   const value=await res.json();
   if(!res.ok)throw Object.assign(new Error(value.error||'Не удалось обновить адреса'),{status:res.status});
   return value;
  }
  async function refresh(){
   if(working)return;
   const start=version; setWorking(true); reload.hidden=true; tellAddress('Загружаем адреса…',true);
   try{const value=await transmit({action:'list'});if(version!==start)return;snapshot=value;tellAddress();renderAddresses();}
   catch(e){if(version!==start)return;tellAddress(e.status?e.message:'Не удалось загрузить адреса',false,true);reload.hidden=false;}
   finally{if(version===start)setWorking(false);}
  }
  async function save(addresses,primary_id,message,focusId){
   if(working||!snapshot)return;
   const start=version;setWorking(true);tellAddress('Сохраняем…');
   let saved=false;
   try{
    const value=await transmit({action:'save',revision:snapshot.revision,addresses,primary_id});
    if(version!==start)return;
    snapshot=value;editor(false,null,false);renderAddresses();reload.hidden=true;tellAddress();window.CHARI_TOAST?.show(message);saved=true;
   }catch(e){if(version!==start)return;renderAddresses();tellAddress(e.status?e.message:'Не удалось сохранить адрес',false,true);reload.hidden=e.status!==409&&e.status!==401;}
   finally{
    if(version===start){setWorking(false);if(saved)([...list.children].find(r=>r.dataset.address===focusId)?.querySelector('input')||add).focus();}
   }
  }
  add.addEventListener('click',()=>editor(true));
  el('.cab-cancel').addEventListener('click',()=>editor(false));
  reload.addEventListener('click',refresh);field.method.addEventListener('change',adjust);
  addressForm.addEventListener('submit',e=>{
   e.preventDefault();if(working||!snapshot)return;
   for(const input of [field.label,field.city,field.address]){
    input.value=input.value.trim();if(!input.reportValidity())return;
   }
   const id=editing||crypto.randomUUID();
   const a={id,label:field.label.value,city:field.city.value,address:field.address.value,method:field.method.value};
   const addresses=editing?snapshot.addresses.map(old=>old.id===editing?a:old):[...snapshot.addresses,a];
   void save(addresses,field.make_primary.checked||!snapshot.primary_id?id:snapshot.primary_id,editing?'Адрес обновлён':'Адрес сохранён',id);
  });
  const sections=[...root.querySelectorAll('[data-cab-view]')], nav=[...root.querySelectorAll('[data-cab-tab]')];
  let tab='', ordersOpened=false, addressesOpened=false;
  function tabURL(name){
   const url=new URL(location.href);url.hash='account';
   if(name==='profile')url.searchParams.delete('cabinet');else url.searchParams.set('cabinet',name);
   return url;
  }
  function showTab(moveFocus=false){
   const key=new URLSearchParams(location.search).get('cabinet');
   const name=key==='orders'||key==='addresses'?key:'profile';
   if(tab===name&&!moveFocus)return;
   tab=name;
   for(const link of nav){
    link.href=tabURL(link.dataset.cabTab);
    if(link.dataset.cabTab===name)link.setAttribute('aria-current','page');
    else link.removeAttribute('aria-current');
   }
   for(const panel of sections)panel.hidden=panel.dataset.cabView!==name;
   if(name==='profile')void changeEmail('status');
   if(name==='orders'&&!ordersOpened){ordersOpened=true;void loadOrders();}
   if(name==='addresses'&&!addressesOpened){addressesOpened=true;void refresh();}
   if(moveFocus){
    sections.find(p=>p.dataset.cabView===name).focus({preventScroll:true});
    window.scrollTo({top:0,behavior:'instant'});
   }
  }
  for(const link of nav)link.addEventListener('click',e=>{
   if(e.button!==0||e.ctrlKey||e.shiftKey||e.altKey||e.metaKey)return;
   e.preventDefault();
   const url=tabURL(link.dataset.cabTab);
   if(url.href!==location.href)history.pushState(null,'',url);
   showTab(true);
  });
  const syncTab=()=>{if(!session.hidden&&location.hash==='#account')showTab();else if(exitDialog.open)exitDialog.close('no');};
  window.addEventListener('popstate',syncTab);
  window.addEventListener('hashchange',syncTab);
  return {
   open(){view.classList.add('cab-signed-in');showTab();},
   confirmLogout(){
    if(exitDialog.open)return;
    if(typeof exitDialog.showModal!=='function'){if(window.confirm('Вы уверены, что хотите выйти?'))void performLogout();return;}
    exitDialog.returnValue='no';exitDialog.showModal();stay.focus();
   },
   close(){
    if(exitDialog.open)exitDialog.close('no');
    version++;tab='';ordersOpened=addressesOpened=false;controller?.abort();orderController?.abort();mailChangeController?.abort();mailBusy=false;mailPending=null;mailSubmit.disabled=mailCheck.disabled=mailEdit.disabled=false;mailCheck.hidden=true;showMailForm(false,false);mailMessage();snapshot=null;orderRows=[];activeFilter='all';orderSort=null;dateChosen=false;showDateLabel();setDateOpen(false,false);
    for(const b of root.querySelectorAll('[data-filter]'))b.setAttribute('aria-pressed',String(b.dataset.filter==='all'));
    list.replaceChildren();orderList.replaceChildren();currentEmail.textContent='';reload.hidden=true;
    editor(false,null,false);tellAddress();setWorking(false);view.classList.remove('cab-signed-in');
   }
  };
 }
 const dashboard=buildDashboard();
 window.addEventListener('hashchange',loadSession); void loadSession();
})();
