/* ============ sound fx ============ */
let AC;
const activeTimerTones=new Set();
function trackTimerTone(oscillator){
  activeTimerTones.add(oscillator);
  oscillator.onended=()=>activeTimerTones.delete(oscillator);
}
function stopTimerAudio(){
  stopSpeech();
  for(const tone of activeTimerTones){try{tone.stop();tone.disconnect();}catch(e){}}
  activeTimerTones.clear();
}
function beep(freq,dur,type='square',vol=.15,when=0){
  if(isTimerAudioMuted()||!D.settings.sound)return;
  if(typeof memoryState!=='undefined'&&memoryState.playing)return;
  useMixedAudioSession();
  try{
    AC=AC||new (window.AudioContext||window.webkitAudioContext)();
    const o=AC.createOscillator(),g=AC.createGain();
    const level=vol*Math.min(1,Math.max(.1,+D.settings.sfxVolume||.45));
    const start=AC.currentTime+when,end=start+Math.max(.05,dur),attack=Math.min(.018,dur*.25);
    // 矩形波・ノコギリ波も角のない三角波へ寄せ、耳に刺さる成分をなくす
    o.type=type==='sine'?'sine':'triangle';o.frequency.value=freq;
    g.gain.setValueAtTime(.0001,start);
    g.gain.exponentialRampToValueAtTime(Math.max(.0002,level),start+Math.max(.004,attack));
    g.gain.exponentialRampToValueAtTime(.0001,end);
    o.connect(g);g.connect(AC.destination);trackTimerTone(o);o.start(start);o.stop(end+.02);
  }catch(e){}
}
function poan(freq=660,dur=.32,vol=.13,when=0){
  if(isTimerAudioMuted()||!D.settings.sound)return;
  if(typeof memoryState!=='undefined'&&memoryState.playing)return;
  useMixedAudioSession();
  try{
    AC=AC||new (window.AudioContext||window.webkitAudioContext)();
    if(AC.state==='suspended')AC.resume();
    const start=AC.currentTime+when,level=vol*Math.min(1,Math.max(.1,+D.settings.sfxVolume||.45));
    [[1,1],[2.01,.22]].forEach(([ratio,mix],i)=>{
      const o=AC.createOscillator(),g=AC.createGain(),end=start+dur*(i ? .78 : 1);
      o.type='sine';
      o.frequency.setValueAtTime(freq*ratio*1.08,start);
      o.frequency.exponentialRampToValueAtTime(freq*ratio,start+dur*.32);
      g.gain.setValueAtTime(.0001,start);
      g.gain.exponentialRampToValueAtTime(Math.max(.0002,level*mix),start+.018+i*.006);
      g.gain.exponentialRampToValueAtTime(.0001,end);
      o.connect(g);g.connect(AC.destination);trackTimerTone(o);o.start(start);o.stop(end+.03);
    });
  }catch(e){}
}
// 旧ノイズ呼び出しも低いポワンへ変換（カシャカシャ音は生成しない）
const hitNoise=vol=>poan(220,.2,(vol||.25)*.35);
const sfxSlam=()=>{poan(440,.24,.11);poan(660,.3,.08,.045);};
const sfxDone=()=>{poan(659,.28,.12);poan(988,.36,.1,.08);};
const sfxJackpot=()=>{poan(523,.34,.11);poan(784,.38,.1,.1);poan(1047,.46,.09,.2);};
const sfxTick=()=>poan(740,.16,.045);

/* ============ confetti ============ */
const fx=document.getElementById('fx'),ctx=fx.getContext('2d');let parts=[];
function sizeFx(){fx.width=innerWidth;fx.height=innerHeight;}sizeFx();addEventListener('resize',sizeFx);
/* 瞬発演出：フラッシュ＋ショックウェーブ（0.4秒で完結、余韻なし） */
function burst(big){
  const f=document.getElementById('flash');
  if(f){f.classList.remove('hit');void f.offsetWidth;f.classList.add('hit');}
  const s=document.createElement('div');s.className='shock'+(big?' big':'');
  document.body.appendChild(s);setTimeout(()=>s.remove(),big?520:420);
}
function confetti(n=80,big=false){
  const colors=['#ff4d8d','#0e9cc7','#e0a800','#0eab72','#8257e6','#e5387f'];
  for(let i=0;i<n;i++)parts.push({
    x:innerWidth/2+(Math.random()-.5)*120,y:innerHeight*0.42,
    vx:(Math.random()-.5)*(big?16:10),vy:-Math.random()*(big?16:11)-4,
    g:.35,s:Math.random()*(big?10:7)+4,c:colors[Math.random()*colors.length|0],
    r:Math.random()*Math.PI,vr:(Math.random()-.5)*.3,life:90+Math.random()*40
  });
  if(!confetti.on){confetti.on=true;loopFx();}
}
function loopFx(){
  ctx.clearRect(0,0,fx.width,fx.height);
  parts=parts.filter(p=>p.life>0);
  for(const p of parts){
    p.x+=p.vx;p.y+=p.vy;p.vy+=p.g;p.r+=p.vr;p.life--;
    ctx.save();ctx.translate(p.x,p.y);ctx.rotate(p.r);ctx.fillStyle=p.c;
    ctx.globalAlpha=Math.min(1,p.life/40);ctx.fillRect(-p.s/2,-p.s/2,p.s,p.s);ctx.restore();
  }
  if(parts.length)requestAnimationFrame(loopFx);else confetti.on=false;
}
