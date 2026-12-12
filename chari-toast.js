(() => {
  const box = document.createElement('div');
  box.className = 'chari-toast';
  box.hidden = true;
  const live = document.createElement('div');
  live.className = 'chari-toast-live';
  live.setAttribute('role','status');
  live.setAttribute('aria-live','polite');
  live.setAttribute('aria-atomic','true');
  document.body.append(box,live);
  let timer, announcement;
  function clear(){
    clearTimeout(timer);
    cancelAnimationFrame(announcement);
    box.hidden = true;
    box.replaceChildren();
    live.textContent = '';
  }
  function arm(){clearTimeout(timer);timer=setTimeout(clear,3500);}
  function show(message,{cart=false,kind='success'}={}){
    clear();
    const mark=document.createElement('span'), text=document.createElement('span');
    box.dataset.kind=kind;
    mark.className='chari-toast-mark';mark.setAttribute('aria-hidden','true');mark.textContent=kind==='notice'?'!':'✓';
    text.className='chari-toast-text';text.textContent=message;
    box.append(mark,text);
    if(cart){
      const action=document.createElement('button');
      action.type='button';action.dataset.goapply='';action.textContent='Корзина';
      box.append(action);
    }
    box.hidden=false;
    announcement=requestAnimationFrame(()=>{live.textContent=message;});
    arm();
  }
  box.addEventListener('focusin',()=>clearTimeout(timer));
  box.addEventListener('focusout',arm);
  window.CHARI_TOAST={show,clear};
})();
