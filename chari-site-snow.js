(() => {
 'use strict';
 const KEY='chari-snow-v1';
 const reduced=matchMedia('(prefers-reduced-motion: reduce)');
 const mast=document.querySelector('#hdr .hr,.mast-inner');
 if(!mast)return;
 const btn=document.createElement('button');
 btn.type='button';btn.className='chari-snow-toggle';
 btn.setAttribute('aria-label','Снег на сайте');
 // Snowflake paths: Coolicons, exported from the CHARI Figma file.
 const branchesPath='M10 5.5L12 7.5L14 5.5M16.6292 7.01795L15.8971 9.75L18.6292 10.482M18.6292 13.518L15.8971 14.25L16.6292 16.982M14 18.5L12 16.5L10 18.5M7.37085 16.982L8.10291 14.25L5.37085 13.518M5.37085 10.482L8.10291 9.75L7.37085 7.01795', armsPath='M12 12V3M12 12L19.7943 7.5M12 12L19.7943 16.5M12 12V21M12 12L4.20581 16.5M12 12L4.20581 7.5';
 btn.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path opacity=".4" d="'+branchesPath+'"/><path d="'+armsPath+'"/><path class="chari-snow-slash" d="m3.5 3.5 17 17" stroke-width="2.15"/></svg>';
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
 const armsShape=new Path2D(armsPath),branchesShape=new Path2D(branchesPath);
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
   // Use the same six-armed silhouette as the header icon, sized to the flake.
   const zoom=f.r/9;
   ctx.save();ctx.translate(f.x,f.y);ctx.rotate(f.phase+t*.00024);ctx.scale(zoom,zoom);ctx.translate(-12,-12);
   ctx.strokeStyle=f.r>4.1?'#83b5dd':'#75a9d4';
   ctx.lineCap='round';ctx.lineJoin='round';ctx.lineWidth=Math.max(2,.77/zoom);
   ctx.globalAlpha=f.alpha;ctx.stroke(armsShape);
   ctx.globalAlpha=f.alpha*.75;ctx.stroke(branchesShape);
   ctx.restore();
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
