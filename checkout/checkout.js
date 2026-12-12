(() => {
 'use strict';
 const id = name => document.getElementById(name);
 const form = id('order'), pay = id('pay'), result = id('result'), finish = id('finish');
 const recipient = id('recipient'), city = id('city'), address = id('address');
 let items = [], done = false;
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
  pay.disabled=done||!items.length;
  pay.textContent=done?'Данные проверены':'Проверить данные';
  id('subscription-note').hidden=!items.some(x=>x.club);
  id('total').textContent=`${total()} BYN`;
  list.replaceChildren(...items.map(item=>{
   const row = document.createElement('li'), img = document.createElement('img'), label = document.createElement('span'), price = document.createElement('strong');
   img.src=`/img/${item.img}.webp`; img.alt=''; img.width=48; img.height=50; img.loading='lazy';
   label.textContent=item.club?item.n:catalogTitle(item)+(item.variant?' · '+item.variant:'');
   price.textContent=`${item.p} BYN`; row.append(img,label,price); return row;
  }));
  alignItemsScrollbar();
  updateItemsEdge();
 }
 function carrier(){
  id('carrier').textContent=form.querySelector('input[name=carrier]:checked')?.value||'Доставка';
 }
 const phone = id('phone'), telegram = id('telegram'), gift = id('gift'), list = id('items');
 function alignItemsScrollbar(){
  list.style.setProperty('--items-gutter',Math.max(0,list.offsetWidth-list.clientWidth)+'px');
 }
 const summary=list.closest('.summary');
 function updateItemsEdge(){
  const extra=list.scrollHeight-list.clientHeight;
  summary.toggleAttribute('data-items-overflow',extra>1);
  summary.toggleAttribute('data-items-more',extra-list.scrollTop>1);
 }
 function measureItems(){alignItemsScrollbar();updateItemsEdge();}
 if(typeof ResizeObserver==='function')new ResizeObserver(measureItems).observe(list,{box:'border-box'});
 else addEventListener('resize',measureItems);
 list.addEventListener('scroll',updateItemsEdge,{passive:true});
 document.fonts?.ready.then(measureItems);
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
 form.addEventListener('input',()=>{
  if(!done)return;
  done=false;finish.hidden=true;result.textContent='';result.removeAttribute('data-result');sync();
 });
 form.addEventListener('submit',e=>{
  e.preventDefault();
  if(done||!items.length)return;
  for(const field of [recipient,city,address])field.setCustomValidity(field.value.trim()?'':'Заполни это поле');
  validateGiftContact();
  if(!form.reportValidity())return;
  done=true;
  result.dataset.result='success';
  result.textContent='Контакты и данные доставки заполнены.';
  finish.hidden=false;
  sync();
 });
 sync();carrier();
})();
