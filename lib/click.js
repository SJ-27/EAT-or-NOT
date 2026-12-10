(()=>{
let ac=null;
function snd(){try{
  ac=ac||new(window.AudioContext||window.webkitAudioContext)();if(ac.state==='suspended')ac.resume();
  const t=ac.currentTime+.002,sr=ac.sampleRate,b=ac.createBuffer(1,Math.floor(sr*.014),sr),d=b.getChannelData(0);
  for(let i=0;i<d.length;i++)d[i]=(Math.random()*2-1)*Math.pow(1-i/d.length,4);
  const n=ac.createBufferSource();n.buffer=b;const f=ac.createBiquadFilter();f.type='bandpass';f.frequency.value=3200;f.Q.value=.9;const g=ac.createGain();g.gain.value=.55;n.connect(f).connect(g).connect(ac.destination);n.start(t);
  const o=ac.createOscillator(),og=ac.createGain();o.type='square';o.frequency.setValueAtTime(2100,t);o.frequency.exponentialRampToValueAtTime(700,t+.018);og.gain.setValueAtTime(.05,t);og.gain.exponentialRampToValueAtTime(.0001,t+.025);o.connect(og).connect(ac.destination);o.start(t);o.stop(t+.03);
}catch(e){}}
window.EONClick=snd;
addEventListener('pointerdown',e=>{if(!e.isTrusted||e.button>0)return;const t=e.target;if(t&&t.closest&&t.closest('a,button,[role=button],input,label,select,summary,.trk,.song,.act,.list li,[data-m],[onclick]'))snd()},true);
})();
