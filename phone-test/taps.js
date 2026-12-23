// real finger taps with the phone's own keyboard open: does every one count?
const {_android}=require('playwright'),{execSync}=require('child_process'),fs=require('fs');
const sh=c=>{try{return execSync(c,{encoding:'utf8',maxBuffer:5e7,stdio:['ignore','pipe','pipe']})}catch(e){return'ERR '+String(e.stderr||e.message).slice(0,300)}}, wait=ms=>new Promise(r=>setTimeout(r,ms));
let n=0;const shot=name=>{n++;try{sh(`adb exec-out screencap -p > s${n}.png`);sh(`convert s${n}.png -resize 540x -quality 72 s${n}.jpg`);const b=fs.readFileSync(`s${n}.jpg`).toString('base64');for(let i=0;i<b.length;i+=3000)console.log(`@@${String(n).padStart(2,'0')}-${name}@@${b.slice(i,i+3000)}`)}catch(e){}};
(async()=>{const [d]=await _android.devices();const y0=+((sh('adb shell dumpsys window').match(/statusBars[^\n]*?frame=\[0,0\]\[\d+,(\d+)\]/)||[])[1]||0);console.log('phone',d.model(),'bar',y0);
for(const [pkg,k,pop] of[['app.debtmanager','dm','nudge'],['app.debtkiller','dk','guilt']]){
  sh(`adb shell am start -W -n ${pkg}/.MainActivity`);await wait(9000);const p=await(await d.webView({pkg})).page();
  const kb=()=>/mInputShown=true/.test(sh('adb shell dumpsys input_method'));
  const tap=async s=>{const r=await p.evaluate(s=>{const b=document.querySelector(s).getBoundingClientRect();return[(b.left+b.width/2)*devicePixelRatio,(b.top+b.height/2)*devicePixelRatio,b.bottom<=innerHeight]},s);sh(`adb shell input tap ${Math.round(r[0])} ${Math.round(r[1]+y0)}`);return r[2]};
  await tap(`#${k}new`);await wait(1500);await tap(`#${k}done`);await wait(900);
  let ok=0,open=0,tries=0;
  for(const v of[100000,200000,300000,400000,500000,900000]){await tap('#change');await wait(1200);await tap('#limit');await wait(300);await p.fill('#limit',String(v));await wait(1500);tries++;if(kb())open++;await tap('#setup .go');await wait(1300);const got=await p.evaluate(()=>[document.getElementById('limits').open,document.getElementById('of').innerText]);if(!got[0]&&got[1].includes(v.toLocaleString('en-IN')))ok++;else{console.log(pkg,'limit',v,'not saved',got);shot(k+'-limit-missed');await p.evaluate(()=>document.getElementById('limits').close())}if(v===100000)shot(k+'-limit')}
  console.log('STEP',pkg,`Save with the keyboard open: ${ok} of ${tries} saved, keyboard was open ${open} times`);
  ok=0;open=0;tries=0;let onscreen=0;
  for(let i=1;i<=12;i++){const was=await p.evaluate(()=>+document.getElementById('xn').textContent||0);await tap('#hand');await wait(900);await p.fill('.draft input[id^=a]',String(i));const last=i%2?'r':'a';await p.fill('.draft input[id^=r]','Tea '+i);await tap(`.draft input[id^=${last}]`);await wait(1500);tries++;if(kb())open++;if(i<3)shot(k+'-typing-'+i);if(await tap('.draft .go'))onscreen++;await wait(1700);const now=await p.evaluate(()=>+document.getElementById('xn').textContent||0);if(now===was+1)ok++;else{console.log(pkg,'payment',i,'missed',was,now);shot(k+'-pay-missed');await p.evaluate(()=>document.querySelector('.draft .row button:last-child')?.click());await wait(600)}
    await p.evaluate(x=>{const g=document.getElementById(x);if(g.open)g.close();scrollTo(0,0)},pop);await wait(500)}
  console.log('STEP',pkg,`Record payment with the keyboard open: ${ok} of ${tries} recorded, keyboard was open ${open} times, button in view ${onscreen} times`);
  await tap('#opts');await wait(900);shot(k+'-options');await p.evaluate(()=>document.getElementById('options').close());
  await wait(1500);console.log('STEP',pkg,'tidy up:',await p.evaluate(async k=>{const c=JSON.parse(localStorage.getItem(k+'.code')),h=[...new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(k+'-id:'+c)))].map(b=>b.toString(16).padStart(2,'0')).join('');const u=DB_URL+'/b/'+h,j=await(await fetch(u+'.json')).json()||{};let n=0;for(const g of['l','e'])for(const i in j[g]||{}){await fetch(`${u}/${g}/${i}.json`,{method:'DELETE'});n++}return n+' entries removed, left: '+JSON.stringify(await(await fetch(u+'.json')).json())},k));
  sh('adb shell input keyevent 3');await wait(1000)}
process.exit(0)})().catch(e=>{console.log('STOPPED',e.stack);shot('stopped');process.exit(1)});
