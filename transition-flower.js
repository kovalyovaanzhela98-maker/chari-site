(() => {
 'use strict';
 const revealAfter=240;
 const motion=matchMedia('(prefers-reduced-motion: reduce)');
 const tickets=new Set();
 let indicator, frameId=0;
 function painter(c){
  const g=c.getContext('2d'),mark=new Path2D();
  const shape=new Path2D('M186.986 51.6809L162.284 17.4883C131.786 -16.9014 74.4093 2.54669 71.4243 48.6719C70.5688 61.9236 72.2282 75.917 71.2128 89.2439C58.6573 94.0742 44.7292 96.9799 32.3241 101.984C-11.3781 119.615 -10.5884 181.283 33.6121 198.45C45.7445 203.163 59.0757 206.228 71.3538 210.697C72.0918 223.981 70.5876 237.97 71.4244 251.175C74.3858 297.976 132.867 317.166 162.97 281.636L187.263 248.663C204.632 252.104 224.145 263.685 242.101 262.662C280.12 260.488 304.042 216.513 283.392 183.949L258.93 149.93L282.739 117.127C307.586 78.0857 272.392 28.2005 226.932 38.9079L186.995 51.6809L186.986 51.6809Z');
  mark.addPath(shape,new DOMMatrix().translate(359,226).rotate(15).scale(.35).translate(-146,-150));
 const phase=(t,a,b)=>Math.max(0,Math.min(1,(t-a)/(b-a)));
 const ease=x=>x*x*(3-2*x);
 return t=>{
 g.resetTransform();g.clearRect(0,0,c.width,c.height);
 const scale=c.width/112;
 g.setTransform(scale,0,0,scale,c.width/2-360*scale,c.height/2-225*scale);
 g.save();g.clip(mark);g.fillStyle='#E8CFD8';g.fillRect(280,142,160,169);
 g.globalAlpha=1-ease(phase(t,2.64,2.97));
 const up=ease(phase(t,.08,1.9)), finish=ease(phase(t,1.69,2.32));
 const y=288-110*up-18*finish;
 const alive=Math.sin(Math.PI*phase(t,.02,2.34))**.82;
 const wobble=alive*(Math.exp(-((t-1.6)**2)/.39)*2.3+1.7);
 const wave=(x,back=0)=>y+(back?-6:0)+alive*(back?6.6:5.0)*Math.sin((x-360)/(back?20:25)-t*(back?5.0:6.7)+(back?1.3:0))+(x-360)/55*wobble*Math.sin(6.7*t+.4);
 function trace(back=0){g.beginPath();for(let x=282;x<=438;x+=2){if(x===282)g.moveTo(x,wave(x,back));else g.lineTo(x,wave(x,back));}}
 trace(1);g.lineTo(438,303);g.lineTo(282,303);g.closePath();g.fillStyle='#B693BE';g.fill();
 trace();g.lineTo(438,303);g.lineTo(282,303);g.closePath();let depth=g.createLinearGradient(0,y-3,0,290);depth.addColorStop(0,'#94699B');depth.addColorStop(.64,'#79527F');depth.addColorStop(1,'#67436F');g.fillStyle=depth;g.fill();
 if(alive>.02){
 g.save();g.globalAlpha*=alive*.68;g.beginPath();for(let x=329;x<=392;x++){if(x===329)g.moveTo(x,wave(x)+1.2);else g.lineTo(x,wave(x)+1.2);}let glow=g.createLinearGradient(329,0,392,0);glow.addColorStop(0,'#f9e3ed00');glow.addColorStop(.45,'#f9e3ed');glow.addColorStop(1,'#f9e3ed00');g.strokeStyle=glow;g.lineWidth=1.6;g.stroke();g.restore();
 for(const [x,start,y0,r] of [[349,.52,263,1.8],[372,.77,252,1.3],[360,1.17,237,1.55]]){const f=phase(t,start,start+.62), yy=y0-36*f, xx=x+2.7*Math.sin(6*f);if(f<=0||f>=1||yy<wave(xx)+3)continue;
 g.save();g.globalAlpha*=.48*Math.sin(Math.PI*f);g.strokeStyle='#F7DBEA';g.lineWidth=1;g.beginPath();g.arc(xx,yy,r,0,Math.PI*2);g.stroke();g.restore();}
 }
 g.restore();
 };
 }
 function show(){
  if(indicator)return;
  indicator=document.createElement('div');
  indicator.id='chariPageWait';
  indicator.setAttribute('role','status');
  indicator.setAttribute('aria-label','Загрузка страницы');
  indicator.style.cssText='position:fixed;inset:0;display:grid;place-items:center;pointer-events:none;background:#f8e7ddf0;z-index:94;';
  const c=document.createElement('canvas');
  c.width=c.height=144;
  c.setAttribute('aria-hidden','true');
  c.style.cssText='width:clamp(39px,5vw,48px);height:auto;display:block';
  indicator.append(c);
  const draw=painter(c), start=performance.now();
  function frame(now){
   draw(motion.matches?1.14:((now-start)/1000)%3);
   if(!motion.matches)frameId=requestAnimationFrame(frame);
  }
  document.body.append(indicator);
  frame(start);
 }
 function hide(){
  cancelAnimationFrame(frameId);
  indicator?.remove();
  indicator=null;
 }
 function sync(){
  if([...tickets].some(ticket=>ticket.ready&&ticket.active()))show();else hide();
 }
 function begin(active=()=>true){
  const ticket={active,ready:false};
  const timer=setTimeout(()=>{ticket.ready=true;sync();},revealAfter);
  const stop=()=>{clearTimeout(timer);tickets.delete(ticket);sync();};
  ticket.stop=stop;
  tickets.add(ticket);
  return stop;
 }
 window.chariPageWait={begin};
 const sameStorePage=url=>url.origin===location.origin&&['/','/catalog','/catalog/','/delivery','/delivery/'].includes(url.pathname);
 let stopNavigation=null, expires=0;
 function clearNavigation(){clearTimeout(expires);stopNavigation?.();stopNavigation=null;}
 function follow(signal){
  clearNavigation();
  const stop=begin();
  stopNavigation=stop;
  expires=setTimeout(clearNavigation,12000);
  signal?.addEventListener('abort',()=>{if(stopNavigation===stop)clearNavigation();},{once:true});
 }
 if(window.navigation&&'addEventListener' in window.navigation){
  window.navigation.addEventListener('navigate',event=>{
   if(event.destination.sameDocument||event.downloadRequest!=null||event.formData||!sameStorePage(new URL(event.destination.url)))return;
   follow(event.signal);
  });
 }else document.addEventListener('click',event=>{
  if(event.defaultPrevented||event.button!==0||event.metaKey||event.ctrlKey||event.altKey||event.shiftKey)return;
  const a=event.target.closest('a[href]');
  if(!a||a.hasAttribute('download')||a.target&&a.target!=='_self')return;
  const dest=new URL(a.href);
  if(!sameStorePage(dest)||dest.pathname===location.pathname&&dest.search===location.search)return;
  follow();
 });
 addEventListener('hashchange',()=>{clearNavigation();sync();});
 addEventListener('pagehide',()=>{clearNavigation();for(const ticket of [...tickets])ticket.stop();});
})();
