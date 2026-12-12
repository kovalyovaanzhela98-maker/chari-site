(() => {
 'use strict';
 const id = name => document.getElementById(name);
 const form = id('order'), pay = id('pay'), result = id('result'), finish = id('finish');
 const email = id('email'), recipient = id('recipient'), city = id('city'), address = id('address');
 let items = [], busy = false, done = false;
 function cartItems(){
  try {
   const saved=JSON.parse(localStorage.getItem('chari-cart2')||'[]');
   if (!Array.isArray(saved)) return [];
   const excluded=CHARI_CART_SELECTION.read();
   return [...new Set(saved)].filter(key=>!excluded.has(key)).map(key=>ALL.find(item=>item.id===key)).filter(Boolean);
  } catch { return []; }
 }
 function total(){return items.reduce((sum,item)=>sum+item.p,0)}
 function sync(){
  const next=cartItems();
  if(items.map(x=>x.id).join()!==next.map(x=>x.id).join()){
   done=false;finish.hidden=true;result.textContent='';result.removeAttribute('data-result');
  }
  items=next;
  id('empty').hidden=!!items.length;
  id('checkout-grid').hidden=!items.length;
  pay.disabled=busy||done||!items.length;
  pay.textContent=done?'Готово':busy?'Обрабатываем…':`Оплатить ${total()} BYN`;
  id('subscription-note').hidden=!items.some(x=>x.club);
  id('total').textContent=`${total()} BYN`;
  list.replaceChildren(...items.map(item=>{
   const row = document.createElement('li'), img = document.createElement('img'), label = document.createElement('span'), price = document.createElement('strong');
   img.src=`/img/${item.img}.webp`; img.alt=''; img.width=48; img.height=50; img.loading='lazy';
   label.textContent=item.club?item.n:catalogTitle(item)+(item.variant?' · '+item.variant:'');
   price.textContent=`${item.p} BYN`; row.append(img,label,price); return row;
  }));
  alignItemsScrollbar();
 }
 function carrier(){
  id('carrier').textContent=form.querySelector('input[name=carrier]:checked')?.value||'Доставка';
 }
 const phone = id('phone'), telegram = id('telegram'), gift = id('gift'), list = id('items');
 function alignItemsScrollbar(){
  list.style.setProperty('--items-gutter',Math.max(0,list.offsetWidth-list.clientWidth)+'px');
 }
 if(typeof ResizeObserver==='function')new ResizeObserver(alignItemsScrollbar).observe(list,{box:'border-box'});
 else addEventListener('resize',alignItemsScrollbar);
 phone.addEventListener('beforeinput',e=>{
  if(e.inputType==='insertText'&&e.data&&/[^0-9]/.test(e.data))e.preventDefault();
 });
 function nationalPhone(value){
  const digits=value.replace(/[^0-9]/g,'');
  return digits.length===12&&digits.startsWith('375')?digits.slice(3):digits;
 }
 phone.addEventListener('input',()=>{
  const number=nationalPhone(phone.value);
  if(number!==phone.value){
   const before=phone.value.slice(0,phone.selectionStart??phone.value.length).replace(/[^0-9]/g,'').length;
   const removedPrefix=phone.value.replace(/[^0-9]/g,'').length-number.length;
   phone.value=number;
   const cursor=Math.max(0,before-removedPrefix);
   phone.setSelectionRange(cursor,cursor);
  }
  validateGiftContact();
 });
 function validateGiftContact(){
  const number=phone.value;
  const message=number&&!/^[0-9]{9}$/.test(number)?'Введи девять цифр после +375':
   gift.checked&&!number&&!telegram.value.trim()?'Для подарка укажи телефон или Telegram':'';
  phone.setCustomValidity(message);
  id('gift-contact-note').hidden=!gift.checked;
  for(const copy of form.querySelectorAll('[data-gift-optional]'))copy.hidden=gift.checked;
 }
 function initGiftHelp(){
  const help=id('gift-help'), button=id('gift-help-button'), tip=id('gift-tip');
  let pinned=false, hovering=false, focused=false;
  function paint(){
   const open=pinned||hovering||focused;
   if(open){
    const row=help.parentElement.getBoundingClientRect();
    const rect=button.getBoundingClientRect();
    tip.style.setProperty('--gift-pin',(rect.left+rect.width/2-row.left-5)+'px');
   }
   tip.hidden=!open;
   button.setAttribute('aria-expanded',String(open));
  }
  function close(){pinned=hovering=focused=false;paint();}
  help.addEventListener('pointerenter',e=>{if(e.pointerType==='mouse'){hovering=true;paint();}});
  help.addEventListener('pointerleave',()=>{hovering=false;paint();});
  button.addEventListener('focus',()=>{focused=button.matches(':focus-visible');paint();});
  button.addEventListener('blur',()=>{focused=false;paint();});
  button.addEventListener('click',()=>{if(pinned)close();else{pinned=true;paint();}});
  document.addEventListener('pointerdown',e=>{if(!help.contains(e.target))close();});
  document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!tip.hidden)close();});
  addEventListener('resize',paint);
 }
 gift.addEventListener('change',validateGiftContact);
 telegram.addEventListener('input',validateGiftContact);
 addEventListener('pageshow',validateGiftContact);
 validateGiftContact();
 initGiftHelp();
 form.addEventListener('change',carrier);
 for(const field of [recipient,city,address]) field.addEventListener('input',()=>field.setCustomValidity(''));
 addEventListener('storage',e=>{if(e.key==='chari-cart2'||e.key===CHARI_CART_SELECTION.key||e.key===null)sync()});
 addEventListener('pageshow',sync);
 form.addEventListener('submit',async e=>{
  e.preventDefault();
  if (busy||done||!items.length) return;
  for(const field of [recipient,city,address]) field.setCustomValidity(field.value.trim()?'':'Заполни это поле');
  validateGiftContact();
  if(!form.reportValidity())return;
  const submitted=items.map(x=>x.id);
  const contact=email.value.trim().toLowerCase();
  busy=true;
  sync();
  result.dataset.result='';
  result.textContent='';
  await new Promise(resolve=>setTimeout(resolve,350));
  if(submitted.join()!==cartItems().map(x=>x.id).join()){busy=false;sync();return;}
  const ok=Math.random()<.85;
  done=ok;
  result.dataset.result=ok?'success':'declined';
  result.textContent=ok
   ? 'Тестовая оплата прошла. Деньги не списаны, заказ не создан.'
   : 'Тестовая оплата не прошла. Деньги не списаны. Можно попробовать ещё раз.';
  finish.hidden=!ok;
  busy=false;
  sync();
  if(!ok||!submitted.includes('club01'))return;
  // The optional test receipt can only go to the authenticated, verified account email.
  try{
   const response=await fetch('/api/account-email',{method:'POST',credentials:'same-origin',cache:'no-store',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'session'})});
   const profile=response.ok?await response.json():null;
   if(profile?.email?.toLowerCase()===contact)await window.chariTestCheckoutEmail?.('success',submitted,result);
  }catch{}
 });
 sync();carrier();
})();
