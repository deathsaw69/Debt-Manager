// Background music, alert sounds, vibration and the recorded voice. Choices are kept on this phone.
(() => {
const $=i=>document.getElementById(i), NAMES=['Power down','Cash register','Coins','Access denied','Alarm'], LIMIT=10;
const S=Object.assign({vib:true,music:30,alert:80,pick:0},(()=>{try{return JSON.parse(localStorage.getItem('dm.sound'))||{}}catch{return{}}})());
const keep=()=>{try{localStorage.setItem('dm.sound',JSON.stringify(S))}catch{}};
let ac,bed,fx,hum,starting,ends=0,quiet=false;const bufs={};
const ctx=()=>{if(!ac){ac=new (window.AudioContext||window.webkitAudioContext)();bed=ac.createGain();bed.gain.value=0;bed.connect(ac.destination);const c=ac.createDynamicsCompressor();c.threshold.value=-6;c.connect(ac.destination);fx=ac.createGain();fx.connect(c)}return ac};
const load=n=>bufs[n]??=fetch('audio/'+n+'.mp3').then(r=>{if(!r.ok)throw r.status;return r.arrayBuffer()}).then(b=>ctx().decodeAudioData(b)).catch(e=>{delete bufs[n];throw e});
const level=()=>quiet?0:(S.music/100)**1.6*.8, loud=()=>(S.alert/100)**1.4;
const fade=(v,s=.4)=>{if(!ac)return;bed.gain.cancelScheduledValues(ac.currentTime);bed.gain.setTargetAtTime(v,ac.currentTime,s)};

async function music(){if(!S.music)return fade(0);ctx();if(!hum&&!starting){starting=true;try{const b=await load('hum');hum=ac.createBufferSource();hum.buffer=b;hum.loop=true;hum.loopStart=.3;hum.loopEnd=40.3;hum.connect(bed);hum.start(0,.3)}catch{}starting=false}fade(level(),1.2)}
// phones may hold sound back until the first tap, so ask again on every tap until it runs
const wake=()=>{if(document.hidden)return;ctx();if(ac.state!=='running')ac.resume().catch(()=>{});if(!hum)music()};
for(const e of['pointerdown','touchend','keydown'])addEventListener(e,()=>{if(!ac||ac.state!=='running'||(!hum&&S.music))wake()},{capture:true,passive:true});
document.addEventListener('visibilitychange',()=>{if(!ac)return;document.hidden?(stopRec(),ac.suspend()):ac.resume().catch(()=>{})});
addEventListener('load',()=>{wake();load('alert'+(S.pick+1)).catch(()=>{})});

function play(b,vol,at=0){const n=ac.createBufferSource(),g=ac.createGain();g.gain.value=vol;n.buffer=b;n.connect(g);g.connect(fx);const t=Math.max(ac.currentTime,at);n.start(t);const end=t+b.duration;fade(level()*.3,.08);setTimeout(()=>{if(ac.currentTime>=ends-.05)fade(level(),.8)},(end-ac.currentTime)*1000+80);ends=Math.max(ends,end);return n}
const buzz=()=>{if(S.vib)try{navigator.vibrate?.([70,40,140])}catch{}};
let prev;async function alert(){if(!S.alert)return;try{ctx();const up=ac.state!=='running'?ac.resume():0,b=await load('alert'+(S.pick+1));await up;try{prev?.stop()}catch{}prev=play(b,loud())}catch{}}

/* the recorded voice */
let vid,vbuf;const un=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
async function clip(){const v=window.DMvoice?.get();if(!v)return null;if(vid!==v.id){vbuf=await ctx().decodeAudioData(un(v.data).buffer);vid=v.id}return vbuf}
async function speak(after=true){try{const b=await clip();if(!b||!S.alert)return false;await ac.resume();let p=0;for(const x of b.getChannelData(0))p=Math.max(p,Math.abs(x));play(b,Math.min(6,.95/(p||1))*Math.max(.35,loud()),after?ends+.1:0);return true}catch{return false}}
window.DMsound={alert(){buzz();alert()},voice:()=>speak(true)};

let rec,recT;const tell=(t,bad)=>{const e=$('vsay');e.textContent=t;e.classList.toggle('bad',!!bad)};
const kind=()=>['audio/webm;codecs=opus','audio/mp4','audio/ogg;codecs=opus'].find(t=>window.MediaRecorder?.isTypeSupported(t));
const stopRec=()=>{if(rec?.state==='recording')rec.stop()};
function capture(stream,done){const type=kind(),parts=[];rec=new MediaRecorder(stream,{mimeType:type,audioBitsPerSecond:24000});rec.ondataavailable=e=>e.data.size&&parts.push(e.data);
  rec.onstop=async()=>{clearInterval(recT);done?.();rec=null;quiet=false;fade(level());draw();const u=new Uint8Array(await new Blob(parts).arrayBuffer());if(u.length<900){tell('Nothing was recorded. Try again.',1);return}let s='';for(const b of u)s+=String.fromCharCode(b);
    try{await ctx().decodeAudioData(u.slice().buffer);await DMvoice.set(btoa(s),type.split(';')[0]);draw();tell('Saved. This plays when the money drops below 25%.');speak(false)}catch(e){tell(e?.size?'That recording is too long. Keep it under '+LIMIT+' seconds.':'That recording could not be used. Try again.',1)}};
  rec.start()}
async function record(){if(rec){stopRec();return}if(!kind()||!navigator.mediaDevices){tell('This browser cannot record. Use an audio file instead.',1);return}
  let st;try{st=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true,autoGainControl:true}})}catch{tell('The microphone is blocked. Allow it '+(window.Phone?"for this app in your phone's settings":'for this site')+', then try again.',1);return}
  quiet=true;fade(0,.05);capture(st,()=>st.getTracks().forEach(t=>t.stop()));let left=LIMIT;$('vrec').textContent='Stop ('+left+')';tell('Recording. Speak now.');recT=setInterval(()=>{if(--left<=0)stopRec();else $('vrec').textContent='Stop ('+left+')'},1000)}
async function fromFile(f){if(!f)return;try{const b=await ctx().decodeAudioData(await f.arrayBuffer());await ac.resume();tell('Adding it…');const d=ac.createMediaStreamDestination(),n=ac.createBufferSource();n.buffer=b;n.connect(d);capture(d.stream);n.start();setTimeout(stopRec,Math.min(LIMIT,b.duration)*1000+150)}catch{tell('That file is not a sound this phone can open.',1)}}

/* the options screen */
const pct=n=>n?n+'%':'Off';
function draw(){$('ovib').setAttribute('aria-checked',S.vib);for(const k of['music','alert']){$('o'+k).value=S[k];$('o'+k+'v').textContent=pct(S[k])}
  for(const b of $('oalerts').children)b.setAttribute('aria-checked',b.dataset.n==S.pick);
  const has=!!window.DMvoice?.get();$('vplay').hidden=$('vdel').hidden=!has;if(!rec)$('vrec').textContent=has?'Record again':'Record';}
addEventListener('DOMContentLoaded',()=>{
  $('oalerts').append(...NAMES.map((n,i)=>{const b=document.createElement('button');b.type='button';b.textContent=n;b.dataset.n=i;b.setAttribute('role','radio');b.onclick=()=>{S.pick=i;keep();draw();alert()};return b}));
  $('opts').onclick=()=>{draw();tell(window.DMvoice?.get()?'Your recording plays when the money drops below 25%.':'Record up to '+LIMIT+' seconds. It plays when the money drops below 25%.');$('options').showModal()};
  $('oclose').onclick=()=>$('options').close();$('options').addEventListener('close',stopRec);
  $('options').onclick=e=>{if(e.target===$('options'))$('options').close()};
  $('ovib').onclick=()=>{S.vib=!S.vib;keep();draw();buzz()};
  $('omusic').oninput=e=>{S.music=+e.target.value;$('omusicv').textContent=pct(S.music);if(hum)fade(level(),.08);else music()};$('omusic').onchange=keep;
  $('oalert').oninput=e=>{S.alert=+e.target.value;$('oalertv').textContent=pct(S.alert)};$('oalert').onchange=()=>{keep();alert()};
  $('vrec').onclick=record;$('vplay').onclick=()=>speak(false);$('vdel').onclick=async()=>{await DMvoice.set(null);draw();tell('Deleted.')};
  $('vfile').onclick=()=>$('vpick').click();$('vpick').onchange=()=>{fromFile($('vpick').files[0]);$('vpick').value=''};
  // an Android app without the microphone sends you to the browser to record; it syncs back
  if(window.Phone&&!Phone.mic?.()){$('vrec').hidden=$('vfile').hidden=true;$('vweb').hidden=false;$('vweb').onclick=()=>{$('vweb').href=DMvoice.link()}}
  if(!navigator.vibrate)$('ovibrow').hidden=true;
  if(!window.DMvoice)$('vsay').parentNode.hidden=true;
  window.DMvoice?.onchange(()=>{if($('options').open)draw()});draw()});
})();
