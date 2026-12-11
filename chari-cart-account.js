(() => {
 'use strict';
 const form = document.getElementById('emailForm');
 if (!form) return;
 const q = id => document.getElementById(id);
 const choice = [...form.querySelectorAll('input[name="ca-method"]')];
 const identity = q('accountEmail'), code = q('ca-code'), button = q('sendCode');
 const message = q('accountMessage'), reset = q('ca-login-reset');
 let stage = 'identity';
 function tell(text) { message.textContent = text; message.hidden = !text; }
 function mode() { return choice.find(el => el.checked)?.value || 'email'; }
 function showIdentity(focus = false) {
  stage = 'identity';
  choice.forEach(el => {el.disabled = false});
  const phone = mode() === 'phone';
  identity.disabled = false; identity.value = ''; identity.type = phone ? 'tel' : 'email';
  identity.inputMode = phone ? 'tel' : 'email'; identity.placeholder = phone ? '+375 (__) ___-__-__' : 'name@example.com';
  identity.removeAttribute('aria-invalid');
  q('ca-login-label').textContent = phone ? 'Номер телефона' : 'Электронная почта';
  q('ca-login-identity').hidden = false; q('ca-login-code').hidden = true; code.disabled = true; code.value = '';
  button.hidden = false; button.textContent = 'Получить код'; reset.hidden = true; tell('');
  if (focus) identity.focus();
 }
 choice.forEach(el => el.addEventListener('change', () => showIdentity()));
 reset.addEventListener('click', () => showIdentity(true));
 form.addEventListener('submit', event => {
  event.preventDefault();
  if (stage === 'identity') {
   const value = identity.value.trim();
   const isPhone = mode() === 'phone';
   const valid = isPhone ? /^\+?[\d\s()-]+$/.test(value) && /^\d{7,15}$/.test(value.replace(/\D/g,'')) : /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
   if (!valid) { identity.setAttribute('aria-invalid', 'true'); tell(isPhone ? 'Проверь номер телефона.' : 'Проверь адрес почты.'); identity.focus(); return; }
   identity.value = ''; identity.disabled = true; q('ca-login-identity').hidden = true;
   stage = 'code'; choice.forEach(el => {el.disabled = true});
   q('ca-login-code').hidden = false; code.disabled = false; code.removeAttribute('aria-invalid'); reset.hidden = false;
   button.textContent = 'Войти'; tell('Для примера введи 000000. Настоящий код не отправлен.'); code.focus();
  } else if (stage === 'code') {
   if (code.value.trim() !== '000000') { code.setAttribute('aria-invalid','true'); tell('Для тестового входа используй код 000000.'); code.focus(); return; }
   code.value = ''; code.disabled = true; q('ca-login-code').hidden = true;
   stage = 'demo'; button.hidden = true; tell('Демо-вход пройден. Настоящий кабинет пока не подключён.');
   reset.focus();
  }
 });
 window.addEventListener('hashchange', () => {if (location.hash !== '#account') showIdentity()});
})();
