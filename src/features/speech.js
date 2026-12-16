/* ============ audio session ============ */
function useMixedAudioSession(){
  // ambient は他アプリの音声と混在できる。auto のままだと iOS が排他再生を選ぶ場合がある。
  // https://www.w3.org/TR/audio-session/#audio-session-types
  // 非対応ブラウザ・設定を拒否するアプリ内ビューアでも、既存の再生処理は続ける。
  try{
    const session=navigator.audioSession;
    if(session&&session.type!=='ambient')session.type='ambient';
  }catch(e){}
}
useMixedAudioSession();

/* ============ speech ============ */
let voiceReady=false;
const timerVoiceState={serial:0,source:null,gain:null,pending:false,utterance:null,watchdog:null,retry:null,generation:null,scan:0,noticeAt:0};
const TIMER_VOICE_PREFS={model:'gpt-realtime-2.1-mini',voice:'marin',tone:'日本語のみで、明るく、はっきり読み上げてください。入力された語句を省略・翻訳・言い換えせず、そのまま発音してください。短いステップ名も必ず読み、説明や前置きは加えないでください。数字と時間の単位も日本語で発音してください。ひらがなのカウントダウンはその読み方を守り、短く発音してください。'};
const TIMER_COUNTDOWN_JA=['ぜろ','いち','に','さん','よん','ご','ろく','なな','はち','きゅう','じゅう'];
const TIMER_VOICE_TEST='テスト読み上げです。今日もがんばろう！';
function isTimerAudioMuted(){return typeof run!=='undefined'&&!!(run&&run.muted);}
function stopSpeech(){
  timerVoiceState.serial++;timerVoiceState.pending=false;
  clearTimeout(timerVoiceState.watchdog);clearTimeout(timerVoiceState.retry);
  timerVoiceState.utterance=null;
  const source=timerVoiceState.source;timerVoiceState.source=null;
  if(source){source.onended=null;try{source.stop();source.disconnect();}catch(e){}}
  if(timerVoiceState.gain){timerVoiceState.gain.disconnect();timerVoiceState.gain=null;}
  if('speechSynthesis' in window&&(speechSynthesis.speaking||speechSynthesis.pending))speechSynthesis.cancel();
  return timerVoiceState.serial;
}
function isSpeechBusy(){return timerVoiceState.pending||!!timerVoiceState.source||!!timerVoiceState.utterance||('speechSynthesis' in window&&(speechSynthesis.speaking||speechSynthesis.pending));}
function timerSpeechMode(){return typeof run!=='undefined'&&run&&run.speechMode?run.speechMode:D.settings.youTubeAudio?'audio':'tts';}
function speakLater(text,delay){
  const serial=timerVoiceState.serial,mode=timerSpeechMode();
  setTimeout(()=>{if(serial===timerVoiceState.serial)speak(text,null,mode);},delay);
}
function speak(text,cb,mode=timerSpeechMode()){
  if(isTimerAudioMuted() || (typeof memoryState!=='undefined' && memoryState.playing)){if(cb)cb();return;}
  const serial=stopSpeech();
  if(mode==='audio'){playSavedSpeech(text,cb,serial);return;}
  useMixedAudioSession();
  function play(attempt){
    if(serial!==timerVoiceState.serial)return;
    timerVoiceState.pending=false;
    const u=new SpeechSynthesisUtterance(text);
    let started=false,settled=false;
    const active=()=>!settled&&serial===timerVoiceState.serial&&timerVoiceState.utterance===u;
    const finish=message=>{
      if(!active())return;
      settled=true;clearTimeout(timerVoiceState.watchdog);timerVoiceState.utterance=null;
      if(message){
        if(speechSynthesis.speaking||speechSynthesis.pending)speechSynthesis.cancel();
        timerVoiceNotice(message);
      }
      if(cb)cb();
    };
    const retry=()=>{
      if(!active())return;
      settled=true;clearTimeout(timerVoiceState.watchdog);timerVoiceState.utterance=null;
      if(speechSynthesis.speaking||speechSynthesis.pending)speechSynthesis.cancel();
      timerVoiceState.pending=true;
      timerVoiceState.retry=setTimeout(()=>play(1),120);
    };
    u.lang='ja-JP';u.rate=D.settings.rate||1;u.volume=Math.min(1,Math.max(.1,+D.settings.voiceVolume||1));
    const vs=speechSynthesis.getVoices().filter(v=>v.lang.startsWith('ja'));
    if(vs.length)u.voice=vs.find(v=>/Kyoko|O-?ren|Google/.test(v.name))||vs[0];
    u.onstart=()=>{
      if(!active())return;
      started=true;clearTimeout(timerVoiceState.watchdog);
      timerVoiceState.watchdog=setTimeout(()=>finish(speechSynthesis.speaking||speechSynthesis.pending?'読み上げが停止しました。「ステップ名をもう一度」を押してください。':''),Math.max(20000,Array.from(text).length/u.rate*1200+5000));
    };
    u.onend=()=>finish('');
    u.onerror=e=>{if(!active())return;if(!started&&!attempt&&e.error!=='not-allowed')retry();else finish('読み上げを開始できません。「ステップ名をもう一度」を押してください。');};
    // Safariで発話参照が失われないよう保持し、タップ内で待機せず開始する。
    timerVoiceState.utterance=u;
    timerVoiceState.watchdog=setTimeout(()=>{
      if(!active()||started)return;
      if(speechSynthesis.speaking&&!speechSynthesis.paused)u.onstart();
      else if(!attempt)retry();
      else finish('読み上げを開始できません。「ステップ名をもう一度」を押してください。');
    },3000);
    try{if(speechSynthesis.paused)speechSynthesis.resume();speechSynthesis.speak(u);voiceReady=true;}
    catch(e){if(!attempt)retry();else finish('読み上げを開始できません。「ステップ名をもう一度」を押してください。');}
  }
  try{play(0);}catch(e){timerVoiceNotice('この端末ではTTSを利用できません。保存音声をご利用ください。');if(cb)cb();}
}
if('speechSynthesis' in window)speechSynthesis.getVoices();

// 短い句を共有して、ステップ名・時間・リピートの組み合わせごとの再生成を避ける。
function timerVoiceParts(text){
  return String(text||'').split(/[、。！？!?\n]+/u).map(t=>t.trim()).filter(Boolean);
}
// v1の数字だけで生成した英語読みや、旧指示による欠落音声は再利用しない。
async function timerVoiceClipId(text){return 'timer-voice-v2-ja-'+await memoryClipId({text},TIMER_VOICE_PREFS);}
function timerDurationSpeech(sec){
  const total=Math.max(0,Math.ceil(Number(sec)||0)),minutes=Math.floor(total/60),seconds=total%60;
  return `${minutes?minutes+'分':''}${seconds||!minutes?seconds+'秒':''}`;
}
function timerHalfSeconds(sec){
  // 奇数秒と通常のtickの揺れを含める。大幅に遅れた半分通知は再生しない。
  const half=Math.max(0,Number(sec)||0)/2;
  return [...new Set([Math.ceil(half),Math.floor(half),Math.floor(half)-1])].filter(n=>n>0);
}
function timerVoiceClipData(clip){
  const bytes=clip?.pcmBytes;
  return bytes instanceof ArrayBuffer&&bytes.byteLength>0&&bytes.byteLength%2===0?bytes:null;
}
function timerVoicePlan(routine,active=null){
  // 設定画面では全種類。実行画面では選択中のモードと今回のメッセージだけを対象にする。
  const texts=[],steps=routine?.steps.slice(active?.idx||0)||[];
  const countdown=!active||active.timerMode==='down';
  const half=sec=>timerHalfSeconds(sec).map(n=>`あと${timerDurationSpeech(n)}です。`);
  if(!active)texts.push(TIMER_VOICE_TEST,
    '10分たちました。今はどうですか。必要なら追加して大丈夫です。',
    '5分たちました。いま、どのくらい食べたい気持ちですか。','10分たちました。いま、どのくらい食べたい気持ちですか。');
  if(!active||active.microEntry)texts.push('まず10秒だけです。','10秒できた！',...half(10));
  if(!active||!active.checklistMode){
    for(const step of steps){
      texts.push(step.name);
      if(countdown)texts.push(`${timerDurationSpeech(step.sec)}です。`,...half(step.sec));
      if(D.settings.moti)texts.push(...(active?.messageTexts?.get(step.id)||step.texts||[]));
    }
    if(routine&&D.settings.moti)texts.push(...(active?.hitokoto||D.hitokoto));
    if(!active||!countdown)texts.push('実時間計測です。終わったら次へを押してください。');
    if(!active||countdown&&steps.length>1)texts.push('時間です！');
    if(countdown)texts.push(...TIMER_COUNTDOWN_JA.slice(active?1:0));
  }
  if(!active||active.checklistMode){
    if(routine)texts.push(`${routine.name}。チェックリストを始めます。`);
    if(countdown)texts.push('時間です。チェックを続けるか、終了を押してください。');
  }
  if(routine)texts.push(runCompletionSpeech(routine.name,true),runCompletionSpeech(routine.name,false));
  return [...new Set(texts.flatMap(timerVoiceParts))];
}
function timerAudioContext(){
  useMixedAudioSession();
  AC=AC||new (window.AudioContext||window.webkitAudioContext)();
  return AC;
}
function timerVoiceStatus(message){
  const el=document.getElementById('youTubeAudioStatus');if(el)el.textContent=message;
}
function timerVoiceNotice(message){
  if(typeof run!=='undefined'&&run){
    const help=document.getElementById('runSpeechHelp');if(help&&!run.audioJob)help.textContent=message;
  }else timerVoiceStatus(message);
  if(!timerVoiceState.noticeAt||Date.now()-timerVoiceState.noticeAt>12000){timerVoiceState.noticeAt=Date.now();toast(message);}
}
async function playSavedSpeech(text,cb,serial){
  timerVoiceState.pending=true;
  let gain;
  try{
    // resume はタップの同期処理内で呼ぶ。HTMLAudioElement / MediaSession は使わない。
    const ac=timerAudioContext();
    // Safariがユーザー操作を待ち続ける場合にも、案内の処理を終えられるようにする。
    const resuming=ac.state==='running'?Promise.resolve():Promise.race([
      ac.resume().catch(()=>{}),new Promise(resolve=>setTimeout(resolve,3000))
    ]);
    const missing=[];
    const clips=(await Promise.all(timerVoiceParts(text).map(async part=>{
      const id=await timerVoiceClipId(part),bytes=timerVoiceClipData(await memoryStore('clips','get',id));
      if(!bytes)missing.push(part);
      return bytes;
    }))).filter(Boolean);
    // 中断済みの読み込みが、次のステップや消音後に遅れて再生されないようにする。
    if(serial!==timerVoiceState.serial)return;
    const active=typeof run!=='undefined'&&run;
    if(missing.length&&!active?.audioJob&&!active?.audioError){
      const hint=active?'「保存音声で実行」で再確認できます。':'設定の「YouTubeと併用」から音声を準備してください。';
      timerVoiceNotice(`音声が未保存です：「${missing.slice(0,2).map(t=>t.slice(0,40)).join('」「')}」${missing.length>2?'ほか':''}。${hint}`);
    }
    if(!clips.length){timerVoiceState.pending=false;if(cb)cb();return;}
    await resuming;
    if(serial!==timerVoiceState.serial)return;
    if(ac.state!=='running')throw Error('音声を再生できません。テスト再生をタップし、iPhoneの消音モードも確認してください。');
    const gap=1920,length=clips.reduce((n,bytes)=>n+bytes.byteLength/2,0)+Math.max(0,clips.length-1)*gap;
    if(!length){timerVoiceState.pending=false;if(cb)cb();return;}
    const buffer=ac.createBuffer(1,length,24000),channel=buffer.getChannelData(0);
    let offset=0;
    for(const bytes of clips){
      if(bytes.byteLength%2)throw Error('保存音声を読み取れません。音声を再度準備してください。');
      const samples=new DataView(bytes);
      for(let i=0;i<bytes.byteLength/2;i++)channel[offset++]=samples.getInt16(i*2,true)/32768;
      offset+=gap;
    }
    const source=ac.createBufferSource();gain=ac.createGain();source.buffer=buffer;
    source.playbackRate.value=Math.min(2,Math.max(.5,Number(D.settings.rate)||1));
    gain.gain.value=Math.min(1,Math.max(.1,Number(D.settings.voiceVolume)||1));
    source.connect(gain);gain.connect(ac.destination);
    source.onended=()=>{
      source.disconnect();gain.disconnect();
      if(serial!==timerVoiceState.serial)return;
      timerVoiceState.source=null;timerVoiceState.gain=null;if(cb)cb();
    };
    timerVoiceState.source=source;timerVoiceState.gain=gain;timerVoiceState.pending=false;source.start();voiceReady=true;
  }catch(e){
    if(serial!==timerVoiceState.serial)return;
    timerVoiceState.pending=false;timerVoiceState.source=null;timerVoiceState.gain=null;if(gain)gain.disconnect();
    // YouTubeを止めないため、失敗時も端末TTSへは戻さず、生成APIも自動で呼ばない。
    timerVoiceNotice(e.message||'保存音声を再生できません。設定から音声を準備してください。');
    if(cb)cb();
  }
}
function setYouTubeAudio(enabled){
  stopSpeech();D.settings.youTubeAudio=!!enabled;save();timerVoiceState.noticeAt=0;
  if(!enabled)cancelYouTubeAudio();
  renderYouTubeAudio();
}
function renderYouTubeAudio(){
  document.getElementById('setYouTubeAudio').checked=!!D.settings.youTubeAudio;
  document.getElementById('youTubeAudioTools').hidden=!D.settings.youTubeAudio;
  const select=document.getElementById('youTubeAudioRoutine'),current=select.value;
  select.replaceChildren();
  for(const r of D.routines.filter(r=>r.steps.length)){
    const option=document.createElement('option');option.value=r.id;option.textContent=`${r.emoji||'▶'} ${r.name}`;select.appendChild(option);
  }
  const common=document.createElement('option');common.value='';common.textContent='共通のお知らせだけ';select.appendChild(common);
  if([...select.options].some(o=>o.value===current)&&current)select.value=current;
  if(D.settings.youTubeAudio)refreshYouTubeAudio();
}
async function missingTimerVoices(parts,signal){
  const missing=[];
  for(const text of parts){
    if(signal?.aborted)throw new DOMException('中止','AbortError');
    const id=await timerVoiceClipId(text);
    if(!timerVoiceClipData(await memoryStore('clips','get',id)))missing.push(text);
  }
  return missing;
}
async function generateTimerVoices(parts,controller,progress,rebuild=false){
  const {signal}=controller;
  const missing=rebuild?parts:await missingTimerVoices(parts,signal);
  if(!missing.length)return 0;
  const key=getOpenAIKey();
  if(!key)throw Error('未保存の音声があります。設定の「AI設定」に共通OpenAIキーを入力してください。');
  if(missing.some(text=>text.length>400))throw Error('400文字を超える案内があります。文章を「。」で区切ってください。');
  let created=0;
  for(const text of missing){
    const id=await timerVoiceClipId(text);
    if(signal.aborted)throw new DOMException('中止','AbortError');
    progress(created+1,missing.length);
    const timeout=setTimeout(()=>controller.abort(),150000);
    let pcm;
    try{pcm=await memoryGenerateClip(text,TIMER_VOICE_PREFS,key,signal);}
    finally{clearTimeout(timeout);}
    // Safariでも保存できるように生のPCMにし、生成に成功した分だけを置換する。
    const record={id,pcmBytes:await pcm.arrayBuffer(),createdAt:Date.now()};
    if(!timerVoiceClipData(record))throw Error('音声データを読み取れませんでした。もう一度準備してください。');
    if(signal.aborted)throw new DOMException('中止','AbortError');
    await memoryStore('clips','put',record);created++;
  }
  return created;
}
async function refreshYouTubeAudio(){
  if(timerVoiceState.generation)return;
  const scan=++timerVoiceState.scan,button=document.getElementById('youTubeAudioPrepare');button.disabled=true;
  timerVoiceStatus('この端末の保存音声を確認しています…');
  try{
    const routine=D.routines.find(r=>r.id===document.getElementById('youTubeAudioRoutine').value),parts=timerVoicePlan(routine);
    const pending=await missingTimerVoices(parts),missing=pending.length,chars=pending.reduce((n,t)=>n+t.length,0);
    if(scan!==timerVoiceState.scan)return;
    timerVoiceStatus(missing?`未保存 ${missing}件・${chars}文字。準備すると、この分の音声生成料金が発生します。`:'✅ このルーチンと共通のお知らせは保存済みです。YouTubeを流してテスト再生してください。');
    button.disabled=!missing;
  }catch(e){if(scan===timerVoiceState.scan)timerVoiceStatus(memoryError(e));}
}
async function prepareYouTubeAudio(rebuild=false){
  if(timerVoiceState.generation)return;
  const key=getOpenAIKey();
  if(!key){timerVoiceStatus('下の「AI設定」に共通OpenAIキーを設定してください。');document.getElementById('setApiKey').focus();return;}
  const routine=D.routines.find(r=>r.id===document.getElementById('youTubeAudioRoutine').value),parts=timerVoicePlan(routine);
  const controller=new AbortController();timerVoiceState.generation=controller;timerVoiceState.scan++;
  const button=document.getElementById('youTubeAudioPrepare'),rebuildButton=document.getElementById('youTubeAudioRebuild'),cancel=document.getElementById('youTubeAudioCancel'),select=document.getElementById('youTubeAudioRoutine');
  rebuildButton.disabled=true;
  button.disabled=true;button.setAttribute('aria-busy','true');cancel.hidden=false;select.disabled=true;
  try{
    const created=await generateTimerVoices(parts,controller,(i,total)=>{
      timerVoiceStatus(`音声を準備中 ${i}/${total}（再利用 ${parts.length-total}）。画面を開いたままお待ちください。`);
    },rebuild);
    timerVoiceState.noticeAt=0;
    timerVoiceStatus(`✅ 音声を保存しました（新規 ${created}・再利用 ${parts.length-created}）。YouTubeを流して「テスト再生」を押してください。`);
  }catch(e){timerVoiceStatus(memoryError(e));}
  finally{
    timerVoiceState.generation=null;button.disabled=false;rebuildButton.disabled=false;button.removeAttribute('aria-busy');cancel.hidden=true;select.disabled=false;
  }
}
function cancelYouTubeAudio(){if(timerVoiceState.generation)timerVoiceState.generation.abort();}
