const {chromium}=require('playwright');(async()=>{const b=await chromium.launch();const p=await b.newPage({viewport:{width:1400,height:900}});
await p.goto('file://'+__dirname+'/hook.html');await p.waitForTimeout(800);
await p.evaluate(()=>__g.newGame(false));
for(let i=0;i<6;i++){await p.waitForTimeout(1000); console.log(await p.evaluate(()=>JSON.stringify({m:__g.mode,dist:__g.S.dist,home:__g.S.homeT,t:__g.S.t,keys:Object.keys(__g.S).slice(0,60).join(',')})));}
await b.close();})();
