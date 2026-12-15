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
 let raf=0,last=0,nextDraw=0,w=0,h=0,scale=1,items=[];
 let rng=2866319;
 const rand=()=>((rng=(Math.imul(1664525,rng)+1013904223)|0)>>>0)/4294967296;
 const bound=(x,a,b)=>Math.max(a,Math.min(x,b));
 function fresh(f={},initial=false){
  const radius=.75+rand()*2.2;
  const r=radius*2;
  f.x=rand()*w;f.y=initial?rand()*h:-12-rand()*95;
  f.r=r;f.speed=30+radius*18+rand()*29;f.drift=(rand()-.42)*29;
  f.phase=rand()*Math.PI*2;f.alpha=.31+rand()*.45;return f;
 }
 function size(){
  w=Math.max(1,document.documentElement.clientWidth);h=Math.max(1,window.innerHeight);
  scale=Math.min(devicePixelRatio||1,1.5,Math.sqrt(2300000/(w*h)));
  canvas.width=Math.round(w*scale);canvas.height=Math.round(h*scale);
  const desired=bound(Math.round(w*h/10000),w<650?33:47,w<650?53:112);
  items=Array.from({length:desired},()=>fresh({},true));
 }
 function tick(t){
  raf=0;if(!enabled||document.hidden||reduced.matches)return;
  if(!w)size();
  if(t<nextDraw){raf=requestAnimationFrame(tick);return;}
  nextDraw=t+27;
  const dt=last?Math.min(.065,(t-last)/1000):0;last=t;
  ctx.setTransform(scale,0,0,scale,0,0);ctx.clearRect(0,0,w,h);
  for(const f of items){
   f.x+=(f.drift+Math.sin(t*.0011+f.phase)*14)*dt;f.y+=f.speed*dt;
   if(f.x>w+10)f.x=-7;
   if(f.x<-10)f.x=w+7;
   if(f.y>h+8){fresh(f);continue;}
   if(f.y<0)continue;
   ctx.beginPath();ctx.arc(f.x,f.y,f.r,0,Math.PI*2);
   ctx.fillStyle=f.r>4.1?'#e7f6ff':'#a9cbea';ctx.globalAlpha=f.alpha;ctx.fill();
   if(f.r>4.1){ctx.strokeStyle='#7faed5';ctx.lineWidth=.45;ctx.stroke();}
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
   if(!moving){ctx.clearRect(0,0,canvas.width,canvas.height);items=[];w=0;}
  }else if(!raf){raf=requestAnimationFrame(tick);}
 }
 function setPreference(value){
  explicit=value;enabled=value==='on';
  try{localStorage.setItem(KEY,value)}catch{}
  sync();
 }
 btn.addEventListener('click',()=>setPreference(btn.dataset.snowState==='on'?'off':'on'));
 window.addEventListener('resize',()=>{if(enabled&&!reduced.matches)size();},{passive:true});
 window.addEventListener('storage',e=>{if(e.key===KEY){explicit=e.newValue;enabled=explicit==='on'||(explicit!=='off'&&!reduced.matches);sync();}});
 document.addEventListener('visibilitychange',sync);
 reduced.addEventListener?.('change',()=>{enabled=explicit==='on'||(explicit!=='off'&&!reduced.matches);sync();});
 sync();
})();
