const {chromium}=require('playwright');(async()=>{const b=await chromium.launch();const p=await b.newPage({viewport:{width:1400,height:900}});
p.on('pageerror',e=>console.log('ERR',e.message));
await p.goto('file://'+__dirname+'/nologo.html');
for(const t of [1500,4000]){await p.waitForTimeout(t);
const d=await p.evaluate(()=>document.getElementById('game').toDataURL('image/png'));
require('fs').writeFileSync(__dirname+`/title_${t}.png`,Buffer.from(d.split(',')[1],'base64'));}
await b.close();})();
