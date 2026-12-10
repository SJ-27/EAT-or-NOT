window.FakeCursor=(()=>{
let el=null,ring=null,x=-60,y=-60,raf=0,gen=0;
const SVG='<svg width="30" height="40" viewBox="-1 -1 14 19" xmlns="http://www.w3.org/2000/svg"><path d="M0 0V15.5L3.6 12.1L6.3 17.6L8.6 16.5L6 11.1H11.2Z" fill="#000" stroke="#fff" stroke-width="1.2" stroke-linejoin="round"/></svg>';
function ensure(){
  if(el&&document.body.contains(el))return;
  const st=document.createElement('style');
  st.textContent='#fkc{position:fixed;left:0;top:0;z-index:2147483646;pointer-events:none;transform-origin:0 0;transition:opacity .25s;opacity:0;will-change:transform}#fkc svg{display:block;transition:transform .09s}#fkc.dn svg{transform:scale(.82)}#fkr{position:fixed;z-index:2147483645;pointer-events:none;width:44px;height:44px;margin:-22px 0 0 -22px;border:3px solid #000;border-radius:50%;box-shadow:0 0 0 2px #fff;opacity:0;transform:scale(.3)}#fkr.go{animation:fkr .45s ease-out}@keyframes fkr{0%{opacity:1;transform:scale(.3)}100%{opacity:0;transform:scale(1.3)}}';
  document.head.appendChild(st);
  el=document.createElement('div');el.id='fkc';el.innerHTML=SVG;document.body.appendChild(el);
  ring=document.createElement('div');ring.id='fkr';document.body.appendChild(ring);
  place();
}
function place(){el.style.transform=`translate(${x-1}px,${y-1}px)`}
const wait=ms=>new Promise(r=>setTimeout(r,ms));
function show(nx,ny){ensure();if(nx!=null){x=nx;y=ny;place()}el.style.opacity='1'}
function hide(){gen++;cancelAnimationFrame(raf);if(el)el.style.opacity='0'}
function move(nx,ny,ms=700,onStep,straight){
  ensure();cancelAnimationFrame(raf);const g=++gen,x0=x,y0=y,dx=nx-x0,dy=ny-y0,len=Math.hypot(dx,dy)||1,bend=straight?0:Math.min(80,len*.18)*(Math.random()<.5?-1:1),t0=performance.now();
  const ox=-dy/len*bend,oy=dx/len*bend;
  return new Promise(res=>{const f=now=>{if(g!==gen)return res(false);const k=Math.min(1,(now-t0)/ms),e=k<.5?4*k*k*k:1-Math.pow(-2*k+2,3)/2,b=Math.sin(Math.PI*e);x=x0+dx*e+ox*b;y=y0+dy*e+oy*b;place();if(onStep)onStep(e);if(k<1)raf=requestAnimationFrame(f);else res(true)};raf=requestAnimationFrame(f)});
}
function center(t){const r=t.getBoundingClientRect();return[r.left+r.width*(.42+Math.random()*.16),r.top+r.height*(.4+Math.random()*.2)]}
function to(t,ms){const[a,b]=center(t);return move(a,b,ms)}
async function click(t){
  ensure();const g=gen;el.classList.add('dn');ring.style.left=x+'px';ring.style.top=y+'px';ring.classList.remove('go');void ring.offsetWidth;ring.classList.add('go');
  try{if(window.EONClick)window.EONClick()}catch(e){}
  await wait(110);el.classList.remove('dn');if(g!==gen)return false;if(t)try{t.click()}catch(e){}return true;
}
async function drag(nx,ny,ms,onStep){ensure();el.classList.add('dn');await wait(140);const r=await move(nx,ny,ms,onStep,true);await wait(120);el.classList.remove('dn');return r}
return{show,hide,move,to,click,drag,wait,get x(){return x},get y(){return y}};
})();
