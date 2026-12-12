(() => {
 const after = {
  accepted:'Тестовое письмо отправлено на подтверждённую почту в твоём профиле.',
  sign_in:'Чтобы получить тестовое письмо, войди в личный кабинет и повтори тест.',
  disabled:'Отправка тестового письма пока не подключена.',
  duplicate:'Тестовое письмо уже запрашивали. Повторить можно через 24 часа.',
  limited:'Дневной лимит тестовых писем исчерпан. Попробуй завтра.',
  unavailable:'Не удалось подтвердить отправку тестового письма.',
 };
 let active;
 window.chariTestCheckoutEmail = async (result, cart, note) => {
  if (result !== 'success' || !cart.includes('club01')) return;
  const original = note.textContent;
  const message = original + ' Запрашиваем тестовое письмо…';
  note.textContent = message;
  if (active) return;
  active = true;
  let status = 'unavailable';
  try {
   const response = await fetch('/api/subscription-test-email',{
    method:'POST',credentials:'same-origin',cache:'no-store',headers:{'Content-Type':'application/json'},
    body:JSON.stringify({outcome:result,cart}),
   });
   status = (await response.json()).status;
  } catch {} finally {
   active = false;
   if (note.dataset.result === 'success' && note.textContent === message) {
    note.textContent = original + ' ' + (Object.hasOwn(after,status) ? after[status] : after.unavailable);
   }
  }
 };
})();
