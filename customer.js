(function(){
 'use strict';
 const $=s=>document.querySelector(s),esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const local={get(key,fallback){try{return localStorage.getItem(key)||fallback}catch{return fallback}},set(key,value){try{localStorage.setItem(key,value)}catch{}}};
 let currency='BYN',rates={BYN:1},date='',ratesError=false;
 const format=new Intl.NumberFormat('ru-RU',{maximumFractionDigits:0}).format;
 function roundDisplay(byn){
  const step=currency==='RUB'?10:1;
  return Math.ceil(byn*rates[currency]/step-1e-10)*step;
 }
 const originals=new WeakMap();
 function updatePrices(){
  const containers=document.querySelectorAll('.pp,.pr,.mpr,.cl small,.total span:last-child,.bag-line-price,#cartTotal,.favorite-details small');
  let roundedCartTotal=0, cartLines=0;
  for(const el of containers){
   const walker=document.createTreeWalker(el,NodeFilter.SHOW_TEXT);let node;
   while(node=walker.nextNode()){
    if(!originals.has(node)&&/\d+(?:[.,]\d+)? BYN/.test(node.data))originals.set(node,node.data);
    const original=originals.get(node);if(!original)continue;
    const next=currency==='BYN'?original:original.replace(/(\d+(?:[.,]\d+)?) BYN/g,(_,n)=>{
     let rounded=roundDisplay(Number(n.replace(',','.')));
     if(el.classList.contains('bag-line-price')&&!el.closest('[data-bag-excluded]')){roundedCartTotal+=rounded;cartLines++;}
     if(el.id==='cartTotal'&&cartLines)rounded=roundedCartTotal;
     return format(rounded)+' '+currency;
    });
    if(node.data!==next)node.data=next;
   }
  }
  const note=ratesError?'Курсы временно недоступны. Цены и оформление — в BYN.':currency==='BYN'?'Цены и оформление — в BYN.':'Примерно по курсу НБРБ на '+date+'. Оформление в BYN.';
  if($('#currencyNote').textContent!==note)$('#currencyNote').textContent=note;
 }
 let pending=false;
 const priceObserver=new MutationObserver(()=>{if(!pending){pending=true;queueMicrotask(()=>{pending=false;updatePrices()})}});
 for(const scope of document.querySelectorAll('main,#layer'))priceObserver.observe(scope,{childList:true,subtree:true});
 $('#currencySelect').addEventListener('change',e=>{currency=rates[e.target.value]?e.target.value:'BYN';local.set('chari-currency',currency);updatePrices()});
 const readRates=url=>fetch(url).then(r=>{if(!r.ok)throw Error();return r.json()});
 const latestRates=location.protocol==='https:'&&location.hostname==='chari.by'
  ? readRates('/api/rates').catch(()=>readRates('/data/rates.json'))
  : readRates('/data/rates.json');
 latestRates.then(data=>{
  if(!['USD','EUR','RUB'].every(k=>Number.isFinite(data.rates?.[k])&&data.rates[k]>0))throw Error();
  rates=data.rates;date=data.date;currency=local.get('chari-currency','BYN');if(!rates[currency])currency='BYN';
  for(const opt of $('#currencySelect').options)opt.disabled=!rates[opt.value];
  $('#currencySelect').value=currency;updatePrices();
 }).catch(()=>{ratesError=true;$('#currencySelect').title='Курсы временно недоступны — цены в BYN';$('#currencyNote').textContent='Курсы временно недоступны. Цены и оформление — в BYN.'});
 updatePrices();
})();
