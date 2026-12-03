const {chromium}=require('playwright');(async()=>{const b=await chromium.launch();const p=await b.newPage({viewport:{width:1400,height:900}});
p.on('pageerror',e=>console.log('ERR',e.message));
await p.goto('file://'+__dirname+'/hook.html');await p.waitForTimeout(800);
await p.evaluate(()=>{try{__g.newGame(false)}catch(e){console.log(e)}}); await p.waitForTimeout(300); console.log(await p.evaluate(()=>[...document.querySelectorAll('dialog')].filter(d=>d.open).map(d=>d.id).join())); await p.evaluate(()=>document.querySelectorAll('dialog').forEach(d=>{if(d.open)d.close()}));
for(let i=0;i<160;i++){await p.waitForTimeout(250); const m=await p.evaluate(()=>__g.mode); if(i%8==0)console.log(i,m); if(m==='decide'){console.log('decide at',i);break}}
await p.waitForTimeout(600);
const d=await p.evaluate(()=>document.getElementById('game').toDataURL('image/png'));
require('fs').writeFileSync(__dirname+'/decide.png',Buffer.from(d.split(',')[1],'base64'));
await p.screenshot({path:__dirname+'/decide_page.png'});
await b.close();})();
