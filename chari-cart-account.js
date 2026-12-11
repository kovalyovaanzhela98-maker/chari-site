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
  dashboard.close(); stage = 'email'; clearInterval(timer); form.hidden = false; session.hidden = true;
  intro.hidden = false;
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
  try{const user=await call('verify',{email:address,code:code.value});code.value='';showSession(user.email);q('v-account').querySelector('[data-cab-view]:not([hidden]) h2')?.focus();}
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
 function buildDashboard(){
  const view=q('v-account'), currentEmail=q('ca-account-email'), status=q('ca-session-message');
  const root=document.createElement('div');root.className='cab';
  root.innerHTML=`
   <aside class="cab-side">
    <nav class="cab-menu" aria-label="Разделы личного кабинета">
     <a class="cab-nav" data-cab-tab="profile" href="#account">Аккаунт</a>
     <a class="cab-nav" data-cab-tab="orders" href="?cabinet=orders#account">Заказы</a>
     <a class="cab-nav" data-cab-tab="addresses" href="?cabinet=addresses#account">Адреса доставки</a>
    </nav>
    <div class="cab-sidebar-exit" data-cab-logout></div>
    <div class="cab-profile-status" data-cab-session-status></div>
   </aside>
   <div class="cab-content">
    <section class="cab-profile" data-cab-view="profile" aria-labelledby="cab-profile-title">
     <h2 id="cab-profile-title" tabindex="-1">Аккаунт</h2>
     <p class="cab-label">Электронная почта</p><div data-cab-email></div>
    </section>
    <section class="cab-orders" data-cab-view="orders" aria-labelledby="cab-orders-title" hidden>
     <h2 id="cab-orders-title" tabindex="-1">Заказы</h2>
     <div class="cab-filters" aria-label="Статус заказа" role="group">
      <button type="button" class="cab-filter" data-filter="all" aria-pressed="true">Все</button>
      <button type="button" class="cab-filter" data-filter="current" aria-pressed="false">Текущие</button>
      <button type="button" class="cab-filter" data-filter="past" aria-pressed="false">Прошлые</button>
      <button type="button" class="cab-filter" data-filter="cancelled" aria-pressed="false">Отменённые</button>
     </div>
     <div class="cab-sort"><label for="cab-sort">По дате</label><select id="cab-sort"><option value="desc">Сначала новые</option><option value="asc">Сначала старые</option></select></div>
     <div class="cab-order-list" aria-live="polite"></div>
    </section>
    <section class="cab-addresses" data-cab-view="addresses" aria-labelledby="cab-addresses-title" hidden>
     <h2 id="cab-addresses-title" tabindex="-1">Адреса доставки</h2>
     <p class="cab-hint">Можно сохранить несколько адресов и выбрать один основной</p>
     <p class="cab-message" role="status" hidden></p>
     <button type="button" class="cab-link cab-reload" hidden>Обновить список</button>
     <div class="cab-address-list" role="radiogroup" aria-label="Основной адрес доставки"></div>
     <button type="button" class="cab-add" data-ticket="ink" aria-expanded="false" aria-controls="cab-address-form">Добавить адрес</button>
     <form id="cab-address-form" class="cab-address-form" hidden>
      <div><label for="cab-label">Как назвать адрес?</label><input id="cab-label" name="label" placeholder="Например, «Мой» или «Подруги»" maxlength="48" autocomplete="off" required></div>
      <div><label for="cab-method">Способ доставки</label><select id="cab-method" name="method"><option value="belpost">Белпочта</option><option value="europost">Европочта</option></select></div>
      <div><label for="cab-city">Город или населённый пункт</label><input id="cab-city" name="city" maxlength="100" autocomplete="address-level2" required></div>
      <div><label for="cab-detail">Адрес и индекс</label><input id="cab-detail" name="address" maxlength="220" autocomplete="street-address" required></div>
      <label class="cab-check"><input name="make_primary" type="checkbox"> Сделать основным</label>
      <p class="cab-hint">Адрес сохранится в аккаунте. <a href="/policy/#account-data" target="_blank" rel="noopener">Подробнее о данных</a></p>
      <div class="cab-form-actions"><button type="submit" class="cab-add" data-ticket="ink">Сохранить</button><button type="button" class="cab-link cab-cancel">Отменить</button></div>
     </form>
    </section>
   </div>`;
  root.querySelector('[data-cab-email]').append(currentEmail);
  root.querySelector('[data-cab-logout]').append(exit);
  root.querySelector('[data-cab-session-status]').append(status);
  exit.classList.add('cab-link');
  session.append(root);
  const el=k=>root.querySelector(k), list=el('.cab-address-list'), info=el('.cab-message'), reload=el('.cab-reload'),
    add=el('.cab-add'), addressForm=el('.cab-address-form'), field=addressForm.elements, orderList=el('.cab-order-list');
  const emptyOrders={all:'Заказов пока нет',current:'Текущих заказов пока нет',past:'Прошлых заказов пока нет',cancelled:'Отменённых заказов пока нет'};
  const orderLabels={current:'Текущий',past:'Завершён',cancelled:'Отменён'};
  const orderSort=el('#cab-sort');
  const dateFormat=new Intl.DateTimeFormat('ru-BY',{dateStyle:'medium',timeZone:'Europe/Minsk'});
  let activeFilter='all', orderRows=[], orderState='loading', orderController;
  function renderOrders(){
   const direction=orderSort.value==='asc'?1:-1;
   const orders=orderRows.filter(o=>activeFilter==='all'||o.status===activeFilter).sort((a,b)=>direction*(a.timestamp-b.timestamp));
   orderList.replaceChildren();
   if(orderState!=='ready'){
    orderList.append(node('p','cab-empty-title',orderState==='loading'?'Загружаем заказы…':'Не удалось загрузить заказы'));
    if(orderState==='error'){
     const retry=node('button','cab-link','Повторить');retry.type='button';retry.addEventListener('click',loadOrders);orderList.append(retry);
    }
   }else if(!orders.length){
    orderList.append(node('p','cab-empty-title',emptyOrders[activeFilter]));
    if(activeFilter==='all')orderList.append(node('p','cab-hint','Здесь будут видны заказы, оформленные на сайте'));
   }else for(const o of orders){
    const row=node('article','cab-order-row');
    row.append(node('strong','',o.title),node('span','',orderLabels[o.status]),node('span','',dateFormat.format(o.timestamp)));
    orderList.append(row);
   }
  }
  for(const button of root.querySelectorAll('[data-filter]'))button.addEventListener('click',()=>{
   activeFilter=button.dataset.filter;
   for(const b of root.querySelectorAll('[data-filter]'))b.setAttribute('aria-pressed',String(b===button));renderOrders();
  });
  orderSort.addEventListener('change',renderOrders);
  async function loadOrders(){
   const start=version;
   orderController?.abort();orderController=new AbortController();
   orderState='loading';renderOrders();
   try{
    const r=await fetch('/api/account-addresses',{method:'POST',credentials:'same-origin',cache:'no-store',signal:orderController.signal,
      headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'orders'})});
    if(!r.ok)throw Error();
    const value=await r.json();if(start!==version)return;
    orderRows=value.orders.map(o=>({title:o.title,status:o.status,timestamp:Date.parse(o.placed_at)})).filter(o=>Object.hasOwn(orderLabels,o.status)&&Number.isFinite(o.timestamp));
    orderState='ready';
   }catch(e){if(start!==version||e.name==='AbortError')return;orderState='error';}
   renderOrders();
  }
  let snapshot=null, version=0, controller, working=false, editing=null;
  function node(tag,className,text){const n=document.createElement(tag);if(className)n.className=className;if(text)n.textContent=text;return n;}
  function tellAddress(text=''){info.textContent=text;info.hidden=!text;}
  function setWorking(value){
   working=value; list.setAttribute('aria-busy',String(value));
   for(const button of list.querySelectorAll('button,input'))button.disabled=value;
   add.disabled=value||!snapshot||snapshot.addresses.length>=12;
   reload.disabled=value;
   addressForm.querySelector('button[type=submit]').disabled=value;
  }
  function editor(open,current=null,returnFocus=true){
   editing=current?.id||null;
   addressForm.hidden=!open;add.setAttribute('aria-expanded',String(open));add.hidden=open;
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
    const copy=node('span','cab-address-copy'), meta=node('span','cab-address-meta');
    ctrl.type='radio';ctrl.name='cab-main-address';ctrl.checked=a.id===snapshot.primary_id;
    card.classList.toggle('is-primary',ctrl.checked);
    ctrl.addEventListener('change',()=>{if(ctrl.checked)void save(snapshot.addresses,a.id,'Основной адрес изменён',a.id);});
    copy.append(node('strong','',a.label),node('span','',a.city+', '+a.address),
     node('span','cab-label',a.method==='belpost'?'Белпочта':'Европочта'));
    if(ctrl.checked)meta.append(node('span','cab-badge','Основной'));
    choice.append(ctrl,copy);card.append(choice,meta);
    const actions=node('div','cab-address-actions'),edit=node('button','cab-link','Изменить'),remove=node('button','cab-link','Удалить');
    edit.type=remove.type='button';edit.addEventListener('click',()=>editor(true,a));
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
   const start=version; setWorking(true); reload.hidden=true; tellAddress('Загружаем адреса…');
   try{const value=await transmit({action:'list'});if(version!==start)return;snapshot=value;tellAddress();renderAddresses();}
   catch(e){if(version!==start)return;tellAddress(e.status?e.message:'Не удалось загрузить адреса');reload.hidden=false;}
   finally{if(version===start)setWorking(false);}
  }
  async function save(addresses,primary_id,message,focusId){
   if(working||!snapshot)return;
   const start=version;setWorking(true);tellAddress('Сохраняем…');
   let saved=false;
   try{
    const value=await transmit({action:'save',revision:snapshot.revision,addresses,primary_id});
    if(version!==start)return;
    snapshot=value;editor(false,null,false);renderAddresses();reload.hidden=true;tellAddress(message);saved=true;
   }catch(e){if(version!==start)return;renderAddresses();tellAddress(e.status?e.message:'Не удалось сохранить адрес');reload.hidden=e.status!==409&&e.status!==401;}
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
   if(name==='orders'&&!ordersOpened){ordersOpened=true;void loadOrders();}
   if(name==='addresses'&&!addressesOpened){addressesOpened=true;void refresh();}
   if(moveFocus){
    sections.find(p=>p.dataset.cabView===name).querySelector('h2').focus({preventScroll:true});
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
  const syncTab=()=>{if(!session.hidden&&location.hash==='#account')showTab();};
  window.addEventListener('popstate',syncTab);
  window.addEventListener('hashchange',syncTab);
  return {
   open(){view.classList.add('cab-signed-in');showTab();},
   close(){
    version++;tab='';ordersOpened=addressesOpened=false;controller?.abort();orderController?.abort();snapshot=null;orderRows=[];activeFilter='all';orderSort.value='desc';
    for(const b of root.querySelectorAll('[data-filter]'))b.setAttribute('aria-pressed',String(b.dataset.filter==='all'));
    list.replaceChildren();orderList.replaceChildren();currentEmail.textContent='';reload.hidden=true;
    editor(false,null,false);tellAddress();setWorking(false);view.classList.remove('cab-signed-in');
   }
  };
 }
 const dashboard=buildDashboard();
 window.addEventListener('hashchange',loadSession); void loadSession();
})();
