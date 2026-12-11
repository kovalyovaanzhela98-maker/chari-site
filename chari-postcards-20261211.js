const CHARI_POSTCARD_HOVER = {
  'pc-color-flower':'postcard-hover-color-flower',
  'pc-mist-landscape':'postcard-hover-mist-landscape',
  'pc-creative-silhouette':'postcard-hover-creative-silhouette',
  'pc-carousel':'postcard-hover-carousel',
  'pc-green-abstract':'postcard-hover-green-abstract',
  'pc-creative-petals':'postcard-hover-creative-petals'
};
/* Order alternates warm/cool designs in the 4- and 2-column catalog. */
const CHARI_POSTCARDS = [
  ['pc-carousel','Карусель','postcard-carousel','#adc6dc','#334961','Открытка со светящейся каруселью.'],
  ['pc-bloom','Время расцветать','postcard-bloom','#ecc3ca','#693e4d','Открытка с розовым цветком.'],
  ['pc-creative-silhouette','Be Creative: силуэт','postcard-creative-silhouette','#cbc1d7','#534165','Открытка из серии Be Creative.'],
  ['pc-flower-shadow','Тень цветка','postcard-flower-shadow','#efc2a8','#683d36','Открытка с тенью цветка на закатном фоне.'],
  ['pc-mist-landscape','Туманный пейзаж','postcard-mist-landscape','#d8e0e5','#384c58','Открытка с горами в тумане.'],
  ['pc-shimmer','Переливы','postcard-shimmer','#d2d3ab','#4c4e38','Открытка с мягкими цветными переливами.'],
  ['pc-star-lines','Линии и звёзды','postcard-star-lines','#b9becf','#404964','Открытка с тонкими линиями и звёздами.'],
  ['pc-creative-petals','Be Creative: лепестки','postcard-creative-petals','#bfd0b5','#3f573c','Открытка из серии Be Creative.'],
  ['pc-green-abstract','Зелёная абстракция','postcard-green-abstract','#d9ddbf','#485339','Открытка с зелёной акварельной абстракцией.'],
  ['pc-color-flower','Цветок в цвете','postcard-color-flower','#dbc0d6','#644662','Открытка с цветком на ярком фоне.'],
].map(([id,n,img,bg,ink,d])=>({id,n,img,p:7,kind:'открытка',d,tone:[bg,ink],hover:CHARI_POSTCARD_HOVER[id]}));
