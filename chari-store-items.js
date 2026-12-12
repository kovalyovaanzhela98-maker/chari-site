// Product definitions shared by the storefront and checkout.
const CLUB={id:'club01',n:'Подписка CHARI · выпуск №01',img:'issue-detox-cover',p:25,per:'месяц',club:1};
const ST=[
  ['k1','Котик с какао','c-cat',4,'стикер','Ворчит, но греется. Виниловый, не боится воды.'],
  ['k2','Ёлочка','c-tree',4,'стикер','Нарядился и недоволен. Виниловый стикер.'],
  ['k3','Волшебник','c-wizard',4,'стикер','Чародей с книжкой и котом в сумке.'],
  ['k4','Лист стикеров №01','issue-detox-stickers',14,'стикерпак','Лист с персонажами из выпуска «Диджитал детокс».'],
  ['k5','Постер «Диджитал детокс»','issue-detox-cover',12,'постер A5','Напоминание отложить телефон. Плотная бумага.'],
  ['k6','Судоку','c-sudoku',5,'карточка','Карточка с судоку на вечер без экрана.'],
  ['k7','«21 день»','c-21',5,'карточка-челлендж','Трекер привычки на 21 день.'],
  ['o1','Ворчун','c-grumpy',7,'открытка',''],
  ['o2','Good things','c-good',7,'открытка','Slow days make big plans.'],
  ['o3','Можно. А зачем?','c-mozhno',7,'открытка','Открытка-коллаж с вопросом на все случаи.'],
  ['o4','Грибочек с какао','c-mush',7,'открытка','Пиксельный уют в зимний вечер.'],
  ['o5','New Year Mood','c-newyear',7,'открытка','Омела и пиксельные звёздочки.'],
  ['o6','Сонная ёлка','c-blur',7,'открытка','Размытая, тёплая, праздничная.'],
  ['o7','Ёлка от руки','c-treedraw',7,'открытка','Ворчун под нарисованной ёлкой.'],
  ['o8','Пусть всё идёт по плану','c-dog',7,'открытка','Для тех, у кого всё по плану. Почти.'],
].map(([id,n,img,p,kind,d])=>({id,n,img,p,kind,d})).concat(CHARI_POSTCARDS);
const ALL=[CLUB,...ST];
function catalogTitle(x){
  if(x.tone)return `Открытка, «${x.n}»`;
  if(x.kind==='открытка')return `Открытка А6, «${x.n}»`;
  if(x.kind==='стикер')return `Стикер, «${x.n}»`;
  return {k4:'Стикерпак №01',k5:'Постер А5, «Диджитал детокс»',k6:'Карточка, «Судоку»',k7:'Карточка-челлендж, «21 день»'}[x.id]||x.n;
}

// Cart choices are separate from membership: unchecked products stay in the cart.
const CHARI_CART_SELECTION=(()=>{
 const key='chari-cart-excluded-v1';
 let memory=new Set();
 function read(){
  try{
   const stored=JSON.parse(localStorage.getItem(key)||'[]');
   if(Array.isArray(stored)) memory=new Set(stored.filter(id=>typeof id==='string'));
  }catch{}
  return new Set(memory);
 }
 function save(ids){
  memory=new Set(ids);
  try{localStorage.setItem(key,JSON.stringify([...memory]));}catch{}
 }
 function retain(cart){
  const before=read(), kept=new Set([...before].filter(id=>cart.includes(id)));
  if(before.size!==kept.size)save(kept);
  return kept;
 }
 function set(id,checked){
  const next=read();
  if(checked)next.delete(id);else next.add(id);
  save(next);
 }
 function setAll(cart,checked){save(checked?[]:cart);}
 return {key,read,retain,set,setAll};
})();
