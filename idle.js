(()=>{
const LIMIT=60000;
const home=new URL('./',document.currentScript.src);
const atHome=location.pathname.replace(/index\.html$/,'')===home.pathname;
const busy=()=>!!document.querySelector('.playing')||[...document.querySelectorAll('video,audio')].some(m=>!m.paused&&!m.ended);
let last=Date.now();
const poke=()=>{last=Date.now()};
['pointermove','pointerdown','keydown','wheel','scroll','touchstart','touchmove'].forEach(e=>addEventListener(e,poke,{passive:true,capture:true}));
setInterval(()=>{
  if(busy()){poke();return}
  if(Date.now()-last<LIMIT)return;
  poke();
  if(atHome){scrollTo({top:0,behavior:'smooth'});return}
  location.href=home.href;
},1000);
})();
