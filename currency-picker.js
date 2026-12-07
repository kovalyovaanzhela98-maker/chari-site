/* The existing native select remains the source of truth for rates and prices. */
(() => {
  const root=document.getElementById('currencyPicker');
  if(!root)return;
  const native=root.querySelector('select');
  const fallback=root.querySelector('.currency-fallback-arrow');
  const trigger=root.querySelector('.currency-trigger');
  const label=root.querySelector('.currency-code');
  const menu=root.querySelector('.currency-menu');
  const choices=[...native.options].map(opt=>{
    const d=document.createElement('button');
    d.type='button';
    d.className='currency-item';
    d.textContent=opt.value;
    d.tabIndex=-1;
    d.setAttribute('role','option');
    menu.append(d);
    return {opt,d};
  });
  const items=()=>choices.filter(x=>!x.opt.disabled);
  function paint(){
    const selected=native.value||'BYN';
    label.textContent=selected;
    trigger.setAttribute('aria-label','Валюта отображения цен: '+selected);
    trigger.title=native.title;
    for(const {opt,d} of choices){
      d.disabled=opt.disabled;
      d.setAttribute('aria-selected',String(opt.value===selected));
    }
  }
  function close(restore=false){
    if(menu.hidden)return;
    menu.hidden=true;
    root.classList.remove('currency-open');
    trigger.setAttribute('aria-expanded','false');
    if(restore)trigger.focus({preventScroll:true});
  }
  function open(edge){
    paint();
    menu.hidden=false;
    root.classList.add('currency-open');
    trigger.setAttribute('aria-expanded','true');
    const all=items();
    const selected=all.find(x=>x.opt.value===native.value);
    const target=edge==='last'?all.at(-1):edge==='first'?all[0]:selected??all[0];
    target?.d.focus({preventScroll:true});
  }
  for(const {opt,d} of choices)d.addEventListener('click',()=>{
    if(opt.disabled)return;
    if(native.value!==opt.value){
      native.value=opt.value;
      native.dispatchEvent(new Event('change',{bubbles:true}));
    }
    paint();close(true);
  });
  trigger.addEventListener('click',()=>menu.hidden?open():close(true));
  root.addEventListener('keydown',e=>{
    if(e.key==='Escape'&&!menu.hidden){e.preventDefault();e.stopPropagation();close(true);return;}
    if(e.key==='Tab'&&!menu.hidden){close(true);return;}
    if(!['ArrowDown','ArrowUp','Home','End'].includes(e.key))return;
    if(menu.hidden&&e.target!==trigger)return;
    e.preventDefault();
    if(menu.hidden){open(e.key==='ArrowUp'||e.key==='End'?'last':e.key==='Home'?'first':null);return;}
    const all=items(), index=all.findIndex(x=>x.d===document.activeElement);
    const i=e.key==='Home'?0:e.key==='End'?all.length-1:e.key==='ArrowDown'?(index+1)%all.length:(index<=0?all.length-1:index-1);
    all[i]?.d.focus({preventScroll:true});
  });
  document.addEventListener('pointerdown',e=>{if(!root.contains(e.target))close();});
  document.addEventListener('focusin',e=>{if(!root.contains(e.target))close();});
  addEventListener('hashchange',()=>close());
  native.addEventListener('change',paint);
  new MutationObserver(paint).observe(native,{subtree:true,attributes:true,attributeFilter:['disabled','title']});
  paint();
  trigger.hidden=false;
  native.hidden=true;
  fallback.setAttribute('hidden','');
})();
