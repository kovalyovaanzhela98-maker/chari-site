(function(){
 'use strict';
 const $=s=>document.querySelector(s),esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const local={get(key,fallback){try{return localStorage.getItem(key)||fallback}catch{return fallback}},set(key,value){try{localStorage.setItem(key,value)}catch{}}};
 let currency='BYN',rates={BYN:1},date='',ratesError=false;
 const format=n=>new Intl.NumberFormat('ru-RU',{maximumFractionDigits:2,minimumFractionDigits:0}).format(n);
 const originals=new WeakMap();
 function updatePrices(){
  const containers=document.querySelectorAll('.pp,.pr,.mpr,.cl small,.total span:last-child,#mbarT span');
  for(const el of containers){
   const walker=document.createTreeWalker(el,NodeFilter.SHOW_TEXT);let node;
   while(node=walker.nextNode()){
    if(!originals.has(node)&&/\d+(?:[.,]\d+)? BYN/.test(node.data))originals.set(node,node.data);
    const original=originals.get(node);if(!original)continue;
    const next=currency==='BYN'?original:original.replace(/≈?(\d+(?:[.,]\d+)?) BYN/g,(_,n)=>'≈'+format(Number(n.replace(',','.'))*rates[currency])+' '+currency);
    if(node.data!==next)node.data=next;
   }
  }
  const note=ratesError?'Курсы временно недоступны. Цены и оформление — в BYN.':currency==='BYN'?'Цены и оформление — в BYN.':'Примерно по курсу НБРБ на '+date+'. Оформление — в BYN.';
  if($('#currencyNote').textContent!==note)$('#currencyNote').textContent=note;
 }
 let pending=false;
 new MutationObserver(()=>{if(!pending){pending=true;queueMicrotask(()=>{pending=false;updatePrices()})}}).observe(document.querySelector('main'),{childList:true,subtree:true});
 $('#currencySelect').addEventListener('change',e=>{currency=rates[e.target.value]?e.target.value:'BYN';local.set('chari-currency',currency);updatePrices()});
 fetch('/api/rates').then(r=>{if(!r.ok)throw Error();return r.json()}).then(data=>{
  if(!['USD','EUR','RUB'].every(k=>Number.isFinite(data.rates?.[k])&&data.rates[k]>0))throw Error();
  rates=data.rates;date=data.date;currency=local.get('chari-currency','BYN');if(!rates[currency])currency='BYN';
  for(const opt of $('#currencySelect').options)opt.disabled=!rates[opt.value];
  $('#currencySelect').value=currency;updatePrices();
 }).catch(()=>{ratesError=true;$('#currencySelect').title='Курсы временно недоступны — цены в BYN';$('#currencyNote').textContent='Курсы временно недоступны. Цены и оформление — в BYN.'});

 // The storefront release does not enable email sign-in.
 $('#accountMessage').textContent='Кабинет пока не открыт. Оставить заявку можно без входа.';
 $('#accountLogin').hidden=true;
 $('#emailForm').addEventListener('submit',e=>e.preventDefault());
 updatePrices();
})();
