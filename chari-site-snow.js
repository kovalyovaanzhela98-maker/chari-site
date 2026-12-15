(() => {
 'use strict';
 const KEY='chari-snow-v1';
 const reduced=matchMedia('(prefers-reduced-motion: reduce)');
 const mast=document.querySelector('#hdr .hr,.mast-inner');
 if(!mast)return;
 const btn=document.createElement('button');
 btn.type='button';btn.className='chari-snow-toggle';
 btn.setAttribute('aria-label','Снег на сайте');
 btn.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 2.5v19M3.8 7.25l16.4 9.5m0-9.5L3.8 16.75M9 4.5l3 3 3-3m-6 15 3-3 3 3M5 10.9l4.08-1.08L8 5.75m8 12.5-1.08-4.07L19 13.1m-14 0 4.08 1.08L8 18.25m8-12.5-1.08 4.07L19 10.9"/><path class="chari-snow-slash" d="m3.5 3.5 17 17" stroke-width="2.15"/></svg>';
 const near=mast.querySelector('.currency-control,.back');
 mast.insertBefore(btn,near??mast.firstChild);
 const canvas=document.createElement('canvas');
 canvas.className='chari-site-snow';canvas.hidden=true;canvas.setAttribute('aria-hidden','true');
 document.body.append(canvas);
 const ctx=canvas.getContext('2d',{alpha:true});
 if(!ctx){btn.remove();canvas.remove();return}
 let explicit=null;
 try{explicit=localStorage.getItem(KEY)}catch{}
 let enabled=explicit==='on'||(explicit!=='off'&&!reduced.matches);
 let raf=0,last=0,geometryDue=0,nextDraw=0,w=0,h=0,scale=1,items=[];
 let banks=new WeakMap(),roofs=[];
 let rng=2866319;
 const rand=()=>((rng=(Math.imul(1664525,rng)+1013904223)|0)>>>0)/4294967296;
 const bound=(x,a,b)=>Math.max(a,Math.min(x,b));
 const targets=[
  '.catalog-card','#favoritesList .favorite-row','.bag-cart-item','.issue-piece figure',
  '.faq-item','.faq-paper .f2card','.ds-steps>li','.ds-faq-list details',
  '.ca-account .ca-login-card','.cab-order-list>li','.cab-address-list>li','.checkout-grid .section','.checkout-grid .summary','.field-cta','.catalog-cta',
  '.footer-inner'
 ].join(',');
 function fresh(f={},initial=false){
  const r=.75+rand()*2.2;
  f.x=rand()*w;f.y=initial?rand()*h:-12-rand()*95;
  f.r=r;f.speed=30+r*18+rand()*29;f.drift=(rand()-.42)*29;
  f.phase=rand()*Math.PI*2;f.alpha=.31+rand()*.45;return f;
 }
 function size(){
  w=Math.max(1,document.documentElement.clientWidth);h=Math.max(1,window.innerHeight);
  scale=Math.min(devicePixelRatio||1,1.5,Math.sqrt(2300000/(w*h)));
  canvas.width=Math.round(w*scale);canvas.height=Math.round(h*scale);
  const desired=bound(Math.round(w*h/10000),w<650?33:47,w<650?53:112);
  items=Array.from({length:desired},()=>fresh({},true));geometryDue=0;
 }
 function bounds(){
  roofs=[];
  // Hidden layouts and stuff under the sticky header are not snow surfaces.
  const header=document.querySelector('#hdr,.mast');
  const mastBottom=header?Math.max(0,header.getBoundingClientRect().bottom):0;
  for(const el of document.querySelectorAll(targets)){
   if(el.closest('[hidden],dialog:not([open])'))continue;
   const r=el.getBoundingClientRect();
   if(r.width<36||r.height<20||r.top<mastBottom+10||r.top>h-3||r.right<4||r.left>w-4)continue;
   if(getComputedStyle(el).visibility!=='visible')continue;
   let b=banks.get(el);
   if(!b){b={level:new Float32Array(26),seed:rand()*8};banks.set(el,b)}
   const margin=Math.min(9,r.width*.075);
   roofs.push({left:r.left+margin,right:r.right-margin,top:r.top+1,bank:b});
   if(roofs.length>=34)break;
  }
  roofs.sort((a,b)=>a.top-b.top);
 }
 function gather(roof,x,r){
  canvas.dataset.snowSettled='true';
  const n=roof.bank.level;
  const idx=Math.round(bound((x-roof.left)/(roof.right-roof.left),0,1)*(n.length-1));
  for(let j=Math.max(0,idx-2);j<=Math.min(n.length-1,idx+2);j++){
   n[j]=Math.min(11,n[j]+(.16+r*.34)*(1-Math.abs(j-idx)*.23));
  }
 }
 function profile(roof){
  const {left,right,top,bank}=roof,n=bank.level;
  const peak=Math.max(...n);
  if(peak<.31)return;
  const width=right-left;
  const step=width/(n.length-1);
  const ridge=[];
  for(let i=0;i<n.length;i++){
   const smoothed=((n[i-1]??n[i])+2*n[i]+(n[i+1]??n[i]))/4;
   const taper=Math.min(1,i*.38,(n.length-1-i)*.38);
   const texture=Math.max(0,Math.sin(i*.65+bank.seed)*1.12+Math.sin(i*1.14)*.45);
   const snow=taper*Math.min(11,smoothed+peak*.38+texture*Math.min(1,peak*.42));
   ridge.push([left+i*step,top-snow]);
  }
  ctx.beginPath();ctx.moveTo(left,top+1.6);ctx.lineTo(...ridge[0]);
  for(let i=1;i<ridge.length-1;i++){
   const a=ridge[i],b=ridge[i+1];ctx.quadraticCurveTo(a[0],a[1],(a[0]+b[0])/2,(a[1]+b[1])/2);
  }
  ctx.lineTo(...ridge.at(-1));ctx.lineTo(right,top+1.6);ctx.closePath();
  const color=ctx.createLinearGradient(0,top-12,0,top+2);
  color.addColorStop(0,'#fff');color.addColorStop(.59,'#eff8ff');color.addColorStop(1,'#bcd8ec');
  ctx.fillStyle=color;ctx.fill();ctx.strokeStyle='#a6c8df80';ctx.lineWidth=.55;ctx.stroke();
 }
 function tick(t){
  raf=0;if(!enabled||document.hidden||reduced.matches)return;
  if(!w)size();
  if(t>=geometryDue){bounds();geometryDue=t+175;}
  if(t<nextDraw){raf=requestAnimationFrame(tick);return;}
  nextDraw=t+27;
  const dt=last?Math.min(.065,(t-last)/1000):0;last=t;
  ctx.setTransform(scale,0,0,scale,0,0);ctx.clearRect(0,0,w,h);
  for(const roof of roofs)profile(roof);
  for(const f of items){
   const prev=f.y;
   f.x+=(f.drift+Math.sin(t*.0011+f.phase)*14)*dt;f.y+=f.speed*dt;
   if(f.x>w+10)f.x=-7;
   if(f.x<-10)f.x=w+7;
   let caught=false;
   for(const roof of roofs){
    if(roof.top>f.y+f.r)break;
    if(prev+f.r<=roof.top&&f.x>roof.left&&f.x<roof.right){gather(roof,f.x,f.r);fresh(f);caught=true;break;}
   }
   if(caught)continue;
   if(f.y>h+8){fresh(f);continue;}
   if(f.y<0)continue;
   ctx.beginPath();ctx.arc(f.x,f.y,f.r,0,Math.PI*2);
   ctx.fillStyle=f.r>2.05?'#e7f6ff':'#a9cbea';ctx.globalAlpha=f.alpha;ctx.fill();
   if(f.r>2.05){ctx.strokeStyle='#7faed5';ctx.lineWidth=.45;ctx.stroke();}
   ctx.globalAlpha=1;
  }
  raf=requestAnimationFrame(tick);
 }
 function sync(){
  const moving=enabled&&!reduced.matches;
  btn.setAttribute('aria-pressed',String(moving));
  btn.disabled=reduced.matches;
  btn.title=reduced.matches?'Снег отключён настройкой уменьшения движения':moving?'Выключить снег':'Включить снег';
  btn.dataset.snowState=moving?'on':'off';
  canvas.hidden=!moving;
  if(!moving||document.hidden){
   cancelAnimationFrame(raf);raf=0;last=0;nextDraw=0;
   if(!moving){ctx.clearRect(0,0,canvas.width,canvas.height);roofs=[];banks=new WeakMap();items=[];w=0;delete canvas.dataset.snowSettled;}
  }else if(!raf){geometryDue=0;raf=requestAnimationFrame(tick);}
 }
 function setPreference(value){
  explicit=value;enabled=value==='on';
  try{localStorage.setItem(KEY,value)}catch{}
  sync();
 }
 btn.addEventListener('click',()=>setPreference(btn.dataset.snowState==='on'?'off':'on'));
 window.addEventListener('resize',()=>{if(enabled&&!reduced.matches)size();},{passive:true});
 window.addEventListener('scroll',()=>{geometryDue=0;},{passive:true});
 window.addEventListener('hashchange',()=>{geometryDue=0;});
 window.addEventListener('storage',e=>{if(e.key===KEY){explicit=e.newValue;enabled=explicit==='on'||(explicit!=='off'&&!reduced.matches);sync();}});
 document.addEventListener('visibilitychange',sync);
 reduced.addEventListener?.('change',()=>{enabled=explicit==='on'||(explicit!=='off'&&!reduced.matches);sync();});
 sync();
})();
