/* ============ RUN ============ */
const CIRC=2*Math.PI*43;
document.getElementById('ringFg').style.strokeDasharray=CIRC;
let run=null,timer=null;
let runPageScrollY=null;

function updateRunSpeechUi(){
  if(!run)return;
  for(const [id,mode] of [['btnRunTts','tts'],['btnRunAudio','audio']]){
    const button=document.getElementById(id),on=run.speechMode===mode;
    button.classList.toggle('on',on);button.setAttribute('aria-pressed',String(on));
  }
  document.getElementById('runSpeechHelp').textContent=run.speechMode==='audio'
    ?'未保存分だけOpenAIで自動生成（有料）。'
    :'TTSは無料。保存音声は未保存分のみ自動生成（有料）。';
}
function clearRunAudioJob(){
  const job=run?.audioJob;
  if(!job)return;
  run.audioJob=null;
  if(timerVoiceState.generation===job.controller)timerVoiceState.generation=null;
  document.getElementById('btnRunAudio').removeAttribute('aria-busy');
  if(job.start){
    const play=document.getElementById('btnPause');play.disabled=false;play.textContent=run.ready?'▶ 再生':'▶ 再開';
  }
}
function cancelRunAudio(){
  if(!run?.audioJob)return;
  run.audioJob.controller.abort();
  clearRunAudioJob();updateRunSpeechUi();
}
async function prepareRunAudio(start=false){
  const active=run,index=run.idx,serial=timerVoiceState.serial,help=document.getElementById('runSpeechHelp');
  // Safariでは端末保存の確認を待つ前に、タップの中で再生を許可する。
  if(start||!active.paused){
    try{const ac=timerAudioContext();if(ac.state!=='running')ac.resume().catch(()=>{});}catch(e){}
  }
  if(!active.audioJob&&timerVoiceState.generation){
    help.textContent='設定で音声を準備中です。完了後に再生してください。';return;
  }
  if(start){
    const play=document.getElementById('btnPause');play.disabled=true;play.textContent='準備中…';
  }
  // モード選択直後に再生を押しても、同じ準備が終わるのを一度だけ待つ。
  if(active.audioJob){if(start)active.audioJob.start=true;return;}
  const job={controller:new AbortController(),start};
  active.audioJob=job;timerVoiceState.generation=job.controller;
  document.getElementById('btnRunAudio').setAttribute('aria-busy','true');
  help.textContent='保存音声を確認中…';
  const current=()=>run===active&&active.audioJob===job;
  try{
    const parts=timerVoicePlan(active.r,active);
    const created=await generateTimerVoices(parts,job.controller,(i,total)=>{
      if(current())help.textContent=`音声生成中 ${i}/${total}（有料）。TTSに切り替えると中止します。`;
    });
    if(!current())return;
    help.textContent=created?`未保存の音声を${created}件保存しました。`:'すべて保存済みです。';
  }catch(e){
    if(!current())return;
    // 有料生成を自動で再試行しない。再生時には保存済みの案内を引き続き使える。
    active.audioError=memoryError(e);help.textContent=active.audioError;
    toast(active.audioError);
  }
  clearRunAudioJob();
  if(job.start)playRun();
  else if(active.idx===index&&serial===timerVoiceState.serial&&!active.paused&&!active.checklistMode)speakCurrentRunStep();
}
function setRunSpeechMode(mode){
  if(!run||!['tts','audio'].includes(mode))return;
  if(mode==='audio'&&run.audioJob)return;
  cancelRunAudio();run.audioError='';
  stopSpeech();run.stepSpeechActive=false;run.halfSpeechActive=false;run.speechMode=mode;
  D.settings.youTubeAudio=mode==='audio';save();timerVoiceState.noticeAt=0;updateRunSpeechUi();
  if(mode==='audio'){
    if(run.muted)document.getElementById('runSpeechHelp').textContent='消音中です。音声を生成・再生するには消音を解除してください。';
    else prepareRunAudio();
    return;
  }
  if(!run.paused&&!run.checklistMode)speakCurrentRunStep();
}
function snapshotRunMessages(){
  if(!run)return;
  if(!run.messageTexts)run.messageTexts=new Map();
  if(!run.hitokoto)run.hitokoto=[...D.hitokoto];
  for(const s of run.r.steps)if(!run.messageTexts.has(s.id))run.messageTexts.set(s.id,[...(s.texts||[])]);
}
function refreshRunMessageTargets(){
  if(!run)return;
  const select=document.getElementById('runMessageTarget'),selected=select.value;
  select.replaceChildren();
  for(const s of run.r.steps){const option=document.createElement('option');option.value=s.id;option.textContent=s.name||'名前なしステップ';select.appendChild(option);}
  const common=document.createElement('option');common.value='__common';common.textContent='共通のひとこと';select.appendChild(common);
  if([...select.options].some(o=>o.value===selected))select.value=selected;
}
function runMessageSource(target){
  if(!run)return null;
  if(target==='__common')return {texts:D.hitokoto,step:null};
  const step=D.routines.find(r=>r.id===run.r.id)?.steps.find(s=>s.id===target);
  return step?{texts:step.texts||[],step}:null;
}
function selectRunMessageTarget(target){
  if(!run)return;
  // Keep drafts for each step when switching the selector or advancing the timer.
  if(!run.messageDrafts)run.messageDrafts=new Map();
  if(!run.messageDrafts.has(target)){
    const source=runMessageSource(target);if(!source)return;
    run.messageDrafts.set(target,{texts:[...source.texts],base:JSON.stringify(source.texts)});
  }
  run.messageTarget=target;document.getElementById('runMessageTarget').value=target;
  document.getElementById('runMessageStatus').textContent='空欄のメッセージは保存時に除きます。';
  renderRunMessageRows();
}
function renderRunMessageRows(){
  if(!run)return;
  const draft=run.messageDrafts?.get(run.messageTarget);if(!draft)return;
  const rows=document.getElementById('runMessageRows');rows.replaceChildren();
  draft.texts.forEach((text,i)=>{
    const row=document.createElement('div');row.className='run-message-row';
    const input=document.createElement('textarea');input.rows=2;input.value=text;input.placeholder='読み上げメッセージ';input.setAttribute('aria-label',`メッセージ ${i+1}`);
    input.oninput=()=>{draft.texts[i]=input.value;};
    const remove=document.createElement('button');remove.type='button';remove.className='btn btn-g btn-sm';remove.textContent='削除';
    remove.onclick=()=>{draft.texts.splice(i,1);renderRunMessageRows();};
    row.append(input,remove);rows.appendChild(row);
  });
}
function addRunMessageRow(){
  const draft=run?.messageDrafts?.get(run.messageTarget);if(!draft)return;
  draft.texts.push('');renderRunMessageRows();document.getElementById('runMessageRows').lastElementChild.querySelector('textarea').focus();
}
function saveRunMessages(){
  const draft=run?.messageDrafts?.get(run.messageTarget),source=runMessageSource(run?.messageTarget);
  if(!draft||!source){toast('編集対象が見つかりません');return;}
  if(JSON.stringify(source.texts)!==draft.base){
    document.getElementById('runMessageStatus').textContent='別の編集で保存内容が変わりました。入力内容を控えてから、対象を開き直してください。';
    run.messageDrafts.delete(run.messageTarget);return;
  }
  const texts=draft.texts.map(t=>t.trim()).filter(Boolean);
  if(source.step){source.step.texts=texts;syncShared(source.step);}else D.hitokoto=texts;
  draft.texts=[...texts];draft.base=JSON.stringify(texts);save();renderRunMessageRows();
  document.getElementById('runMessageStatus').textContent='保存しました。次回の実行から反映します。保存音声で実行すると未保存分を自動生成します（有料）。';
}

function setRunScreenActive(active){
  const el=document.getElementById('run');
  if(active){
    if(runPageScrollY===null)runPageScrollY=window.scrollY;
    document.body.style.setProperty('--run-page-top',`${-runPageScrollY}px`);
    document.body.classList.add('run-open');
    el.classList.add('active');el.scrollTop=0;
  }else{
    cancelRunAudio();
    document.getElementById('libModal').classList.remove('show');
    el.classList.remove('active');
    document.body.classList.remove('run-open');
    document.body.style.removeProperty('--run-page-top');
    if(runPageScrollY!==null){window.scrollTo(0,runPageScrollY);runPageScrollY=null;}
  }
}

function setRunMode(checklist){
  if(!run||!run.ready||run.microEntry||run.source!=='normal'||run.checklistMode===checklist)return;
  cancelRunAudio();
  if(run.speechMode==='audio'&&!run.audioError)updateRunSpeechUi();
  run.checklistMode=checklist;
  stopSpeech();
  if(checklist){
    run.checklistDone=new Set();run.checklistSubDone=new Set();
    run.checklistMinutes=Math.min(1440,Math.max(1,Math.ceil(run.r.steps.reduce((n,s)=>n+(Number(s.sec)||0),0)/60)));
    document.getElementById('checklistMinutes').value=run.checklistMinutes;
    run.targetSec=run.checklistMinutes*60;run.left=run.targetSec;run.leftMs=run.targetSec*1000;
    run.stepElapsedMs=0;run.lastTickAt=Date.now();run.checklistTimeUp=false;
    document.getElementById('runEmoji').textContent='☑';
    setRunStepName('チェックリスト');
    renderRoutineChecklist();updateTimerModeUi();updateRing();updateRemain();
  }else loadStep(false);
}
function setChecklistMinutes(value){
  if(!run||!run.checklistMode||!run.ready)return;
  const minutes=Number(value);
  if(!Number.isInteger(minutes)||minutes<1||minutes>1440){
    document.getElementById('checklistMinutes').value=run.checklistMinutes;
    toast('1〜1440分で入力してね');return;
  }
  run.checklistMinutes=minutes;run.targetSec=minutes*60;run.left=run.targetSec;run.leftMs=run.targetSec*1000;
  updateRing();updateRemain();
}
function renderRoutineChecklist(){
  if(!run||!run.checklistMode)return;
  const el=document.getElementById('routineChecklist');el.innerHTML='';
  document.getElementById('runProg').textContent=`☑ ${run.checklistDone.size} / ${run.r.steps.length} ステップ`;
  for(const s of run.r.steps){
    const item=document.createElement('div');item.className='routine-checklist-item'+(run.checklistDone.has(s.id)?' checked':'');
    const label=document.createElement('label');label.className='checklist-step-label';
    const input=document.createElement('input');input.type='checkbox';input.checked=run.checklistDone.has(s.id);input.disabled=run.ready;
    const text=document.createElement('span');text.textContent=`${s.emoji||'✅'} ${s.name||'名前なしステップ'}`;
    label.append(input,text);item.appendChild(label);
    input.onchange=()=>{
      if(!run||run.ready)return;
      if(input.checked){run.checklistDone.add(s.id);sfxDone();}else run.checklistDone.delete(s.id);
      item.classList.toggle('checked',input.checked);
      document.getElementById('runProg').textContent=`☑ ${run.checklistDone.size} / ${run.r.steps.length} ステップ`;
      updateRemain();
      if(input.checked&&run.checklistDone.size===run.r.steps.length){burst();toast('☑ 全部チェック！好きな時に終了できます');}
    };
    if(s.memo){const memo=document.createElement('div');memo.className='checklist-step-memo';memo.textContent=s.memo;item.appendChild(memo);}
    (s.checklist||[]).forEach((c,k)=>{
      const sub=document.createElement('label');sub.className='checklist-subitem';
      const box=document.createElement('input'),key=`${s.id}:${k}`;box.type='checkbox';box.checked=run.checklistSubDone.has(key);box.disabled=run.ready;
      const caption=document.createElement('span');caption.textContent=c.t;
      box.onchange=()=>{if(box.checked)run.checklistSubDone.add(key);else run.checklistSubDone.delete(key);};
      sub.append(box,caption);item.appendChild(sub);
    });
    el.appendChild(item);
  }
}
function finishChecklistRun(){
  if(!run||!run.checklistMode)return;
  if(run.ready){stopRun();return;}
  advanceRunClock();stopSpeech();
  run.stepRecords=run.r.steps.map(s=>({stepId:s.id,name:s.name,actualSec:0,plannedSec:s.sec,mode:run.timerMode==='up'?'checklist-countup':'checklist-countdown',outcome:run.checklistDone.has(s.id)?'done':'skipped',checklist:(s.checklist||[]).map((c,k)=>({t:c.t,done:run.checklistSubDone.has(`${s.id}:${k}`)}))}));
  run.skips=run.r.steps.length-run.checklistDone.size;
  run.source='checklist';
  for(const s of run.r.steps.filter(s=>run.checklistDone.has(s.id))){
    D.xp+=10;run.xp=(run.xp||0)+10;
    awardRewardPoints(10,`step:${run.startedAt}:${s.id}`,`ルーチンステップ：${s.name}`);
  }
  finishRun(false);
}
function startRun(id,options={}){
  const r=D.routines.find(x=>x.id===id);
  if(!r||!r.steps.length){toast('ステップを追加してから開始してね');return;}
  cancelRunAudio();stopSpeech();
  const startIndex=Math.min(r.steps.length-1,Math.max(0,Number(options.startIndex)||0));
  const stepRecords=(Array.isArray(options.stepRecords)?options.stepRecords:[]).map(x=>Object.assign({},x));
  const priorSkips=Number.isFinite(Number(options.skips))?Number(options.skips):stepRecords.filter(x=>x.outcome==='skipped').length;
  const ready=!!options.paused,journeyId=ready?'':claimJourneyForStart(r.id,options.journeyId||'');
  showScreen('scr-home');
  run={r,idx:startIndex,left:0,leftMs:0,paused:ready,ready,skips:priorSkips,startedAt:ready?0:Date.now(),timerMode:'down',checklistMode:false,muted:!!D.settings.timerMuted,repeatSpeech:!!D.settings.repeatSpeech,repeatText:'',repeatLastAt:0,stepRecords,microEntry:!!options.micro,microEntryDone:false,source:options.source||'normal',journeyId,pendingJourneyId:options.journeyId||''};
  run.speechMode=D.settings.youTubeAudio?'audio':'tts';
  snapshotRunMessages();refreshRunMessageTargets();selectRunMessageTarget(r.steps[startIndex].id);updateRunSpeechUi();
  document.getElementById('runMessageEditor').open=false;
  document.getElementById('runNewStepInput').value='';document.getElementById('runNewStepSec').value=60;
  D.combo=D.combo||0;
  setRunScreenActive(true);
  document.getElementById('runTitle').textContent=`${r.emoji} ${r.name}`;
  document.getElementById('btnPause').textContent=ready?'▶ 再生':'⏸ 一時停止';
  updateRunMuteUi();
  renderRunHabits();
  if(!ready)beep(660,.1);// unlock audio on iOS when playback starts
  loadStep(!ready);
  timer=setInterval(tick,1000);
}
function slamIn(){
  const flash=document.getElementById('flash');
  flash.classList.remove('hit');void flash.offsetWidth;flash.classList.add('hit');
  const runEl=document.getElementById('run');
  runEl.classList.remove('impact');void runEl.offsetWidth;runEl.classList.add('impact');
  ['runEmoji','runStep','runStepCompact','runTime'].forEach(id=>{
    const el=document.getElementById(id);
    el.classList.remove('slam');void el.offsetWidth;el.classList.add('slam');
  });
  const rw=document.querySelector('.ringwrap');
  rw.classList.remove('shake');void rw.offsetWidth;rw.classList.add('shake');
  sfxSlam();
}
function setRunStepName(name){
  document.getElementById('runStep').textContent=name;
  document.getElementById('runStepCompact').textContent=name;
}
function loadStep(speakIt){
  const s=run.r.steps[run.idx];
  run.targetSec=run.microEntry?10:s.sec;run.left=run.targetSec;run.leftMs=run.targetSec*1000;run.stepElapsedMs=0;run.lastTickAt=Date.now();
  run.lastSignalElapsed=0;run.halfDone=false;run.halfSpeechActive=false;run.stepSpeechActive=false;run.currentRecorded=false;run.usedCountUp=run.timerMode==='up';
  document.getElementById('runEmoji').textContent=s.emoji||'✅';
  setRunStepName(s.name);
  document.getElementById('runProg').textContent=run.microEntry?'⚡ 10秒だけの入口':`ステップ ${run.idx+1} / ${run.r.steps.length}`;
  document.getElementById('runNoteContext').textContent=`${run.r.name} › ${s.name}`;
  document.getElementById('runNoteInput').value='';
  if(!run.ready)slamIn();
  updateTimerModeUi();updateRing();renderUpcoming();
  const pool=[...(run.messageTexts?.get(s.id)||s.texts||[]),...(run.hitokoto||D.hitokoto)];
  const moti=pool.length?pool[Math.random()*pool.length|0]:'';
  run.currentMoti=moti;
  run.repeatText=`${s.name}。${D.settings.moti&&moti?moti:''}`.trim();run.repeatLastAt=Date.now();
  document.getElementById('runMoti').textContent=moti||'（下の「読み上げメッセージを追加・編集」から次回用に登録できます）';
  const memoEl=document.getElementById('runMemo');
  memoEl.style.display='block';
  const renderMemo=()=>{
    if((s.memo||'').trim()){
      document.querySelector('.runbtns').after(memoEl);
      memoEl.innerHTML='<div class="run-memo-head"><span>📎 手順メモ</span><button class="memoedit-btn">✏️ 編集</button></div><div class="run-memo-body">'+esc(s.memo).replace(/(https?:\/\/[^\s]+)/g,'<a href="$1" target="_blank" rel="noopener">$1</a>').replace(/\n/g,'<br>')+'</div>';
    }else{
      document.getElementById('runCk').before(memoEl);
      memoEl.innerHTML='<div class="run-memo-head"><span>📎 手順メモ</span></div><button class="memoedit-btn">＋ 手順メモを追加</button>';
    }
    memoEl.querySelector('.memoedit-btn').onclick=()=>{
      memoEl.innerHTML='<div class="run-memo-head"><span>📎 手順メモ</span></div>';
      const ta=document.createElement('textarea');ta.rows=2;ta.value=s.memo||'';ta.placeholder='メモ・リンク';
      const ok=document.createElement('button');ok.className='btn btn-c btn-sm';ok.textContent='✔ 保存';ok.style.marginTop='6px';
      ok.onclick=()=>{s.memo=ta.value.trim();syncShared(s);save();renderMemo();};
      memoEl.appendChild(ta);memoEl.appendChild(ok);ta.focus();
    };
  };
  renderMemo();
  run.ckDone=new Set();
  renderRunCk(s);
  if(speakIt)speakCurrentRunStep();
}
function speakCurrentRunStep(){
  if(!run||run.paused||run.muted||run.checklistMode)return;
  const active=run,s=run.r.steps[run.idx],moti=run.currentMoti;
  const index=run.idx;
  const dur=timerDurationSpeech(run.targetSec);
  const modeGuide=run.microEntry?'まず10秒だけです。':run.timerMode==='up'?'実時間計測です。終わったら次へを押してください。':`${dur}です。`;
  run.halfSpeechActive=false;run.stepSpeechActive=true;
  speak(`${s.name}、${modeGuide}`,()=>{
    if(run!==active||run.idx!==index)return;
    run.stepSpeechActive=false;
    if(!run.paused&&D.settings.moti&&moti)speak(moti);
  });
}
function renderRunCk(s){
  const el=document.getElementById('runCk');
  s.checklist=s.checklist||[];
  const draw=()=>{
    if(!s.checklist.length){el.style.display='none';return;}
    el.style.display='block';
    el.innerHTML='<h4>☑ チェックリスト</h4>';
    s.checklist.forEach((c,k)=>{
      const row=document.createElement('div');
      row.className='ckrow'+(run.ckDone.has(k)?' on':'');
      row.innerHTML=`<span class="box">✓</span><span class="ckt">${esc(c.t)}</span><button class="ckdel">✕</button>`;
      row.onclick=e=>{
        if(e.target.classList.contains('ckdel'))return;
        if(run.ckDone.has(k)){run.ckDone.delete(k);beep(523,.05,'sine',.08);}
        else{
          run.ckDone.add(k);beep(1047,.07,'square',.12);hitNoise(.15);
          if(run.ckDone.size===s.checklist.length){sfxDone();burst();toast('☑ 全部チェック完了！');}
        }
        row.classList.toggle('on',run.ckDone.has(k));
      };
      row.querySelector('.ckdel').onclick=ev=>{ev.stopPropagation();
        s.checklist.splice(k,1);run.ckDone.delete(k);syncShared(s);save();draw();
      };
      el.appendChild(row);
    });
    const addr=document.createElement('div');addr.className='ckaddrow';
    addr.innerHTML=`<input type="text" placeholder="＋ 項目を追加"><button class="btn btn-c btn-sm">追加</button>`;
    const inp=addr.querySelector('input');
    const commit=()=>{const v=inp.value.trim();if(!v)return;s.checklist.push({t:v});syncShared(s);save();draw();el.querySelector('.ckaddrow input').focus();};
    addr.querySelector('button').onclick=commit;
    inp.onkeydown=e=>{if(e.key==='Enter')commit();};
    el.appendChild(addr);
  };
  // 空でも追加できる入口を出す（未使用ステップでは折りたたみ表示）
  if(!s.checklist.length){
    el.style.display='block';
    el.innerHTML='';
    const b=document.createElement('button');
    b.className='memoedit-btn';b.textContent='☑ チェックリスト追加';
    b.onclick=()=>{s.checklist=[];run.ckDone=new Set();
      el.innerHTML='<h4>☑ チェックリスト</h4>';
      const addr=document.createElement('div');addr.className='ckaddrow';
      addr.innerHTML=`<input type="text" placeholder="項目（例：財布）"><button class="btn btn-c btn-sm">追加</button>`;
      const inp=addr.querySelector('input');
      const commit=()=>{const v=inp.value.trim();if(!v)return;s.checklist.push({t:v});syncShared(s);save();draw();};
      addr.querySelector('button').onclick=commit;
      inp.onkeydown=e=>{if(e.key==='Enter')commit();};
      el.appendChild(addr);inp.focus();
    };
    el.appendChild(b);
    return;
  }
  draw();
}
function renderUpcoming(){
  const el=document.getElementById('upcoming');el.innerHTML='';
  const rest=run.r.steps.slice(run.idx+1);
  renderRunNext();
  if(!rest.length){el.innerHTML='<p class="muted">これが最後のステップ！ラストスパート🔥</p>';}
  const secLabel=v=>v>=60?`${Math.floor(v/60)}分${v%60?v%60+'秒':''}`:`${v}秒`;
  rest.forEach((s,j)=>{
    const i=run.idx+1+j;
    const d=document.createElement('div');d.className='uprow';d.dataset.id=s.id;
    d.innerHTML=`<span class="draghandle">≡</span><span class="ue">${esc(s.emoji||'✅')}</span><span class="un">${esc(s.name)}</span>
      <span class="us">${esc(secLabel(s.sec))}</span>
      <button class="ed">✏️</button><button class="mu">↑</button><button class="md">↓</button>`;
    d.querySelector('.mu').onclick=()=>{if(i>run.idx+1){[run.r.steps[i-1],run.r.steps[i]]=[run.r.steps[i],run.r.steps[i-1]];save();renderUpcoming();beep(988,.05);}};
    d.querySelector('.md').onclick=()=>{if(i<run.r.steps.length-1){[run.r.steps[i+1],run.r.steps[i]]=[run.r.steps[i],run.r.steps[i+1]];save();renderUpcoming();beep(784,.05);}};
    d.querySelector('.ed').onclick=()=>{
      const open=[...el.querySelectorAll('.upedit')].find(item=>item.dataset.for===String(s.id));
      el.querySelectorAll('.upedit').forEach(x=>x.remove());
      if(open)return; // トグルで閉じる
      const f=document.createElement('div');f.className='upedit';f.dataset.for=s.id;
      f.innerHTML=`<input type="text" class="en" value="${esc(s.name)}" placeholder="ステップ名">
        <div class="secbtns">
          <button data-d="-60">−1分</button><button data-d="-30">−30</button><button data-d="-10">−10</button>
          <span class="secshow">${esc(secLabel(s.sec))}</span>
          <button data-d="10">＋10</button><button data-d="30">＋30</button><button data-d="60">＋1分</button>
        </div>
        <textarea class="em2" rows="2" placeholder="メモ・リンク">${esc(s.memo||'')}</textarea>
        <div style="display:flex;gap:6px">
          <button class="btn btn-c btn-sm ok" style="flex:1">✔ OK</button>
          <button class="btn btn-g btn-sm rm">🗑 このステップ削除</button>
        </div>`;
      f.querySelector('.en').onchange=e=>{s.name=e.target.value;syncShared(s);save();};
      f.querySelector('.em2').onchange=e=>{s.memo=e.target.value;syncShared(s);save();};
      f.querySelectorAll('.secbtns button').forEach(b=>{
        b.onclick=()=>{s.sec=Math.max(5,s.sec+(+b.dataset.d));syncShared(s);save();f.querySelector('.secshow').textContent=secLabel(s.sec);beep(988,.04,'sine',.06);updateRemain();};
      });
      f.querySelector('.ok').onclick=()=>{save();renderUpcoming();};
      f.querySelector('.rm').onclick=e=>twoTap(e.currentTarget,'🗑 ほんとに削除？',()=>{
        run.r.steps.splice(i,1);save();renderUpcoming();sfxSlam();
      });
      d.after(f);
    };
    el.appendChild(d);
  });
  enableDrag(el,'.uprow',ids=>{
    const head=run.r.steps.slice(0,run.idx+1);
    const rest2=run.r.steps.slice(run.idx+1);
    rest2.sort((a,b)=>ids.indexOf(a.id)-ids.indexOf(b.id));
    run.r.steps=[...head,...rest2];
    save();renderUpcoming();sfxSlam();
  });
  updateRemain();
}
function renderRunNext(){
  const el=document.getElementById('runNext');if(!el||!run)return;
  const next=run.r.steps[run.idx+1];
  if(!next){el.className='nextstep last';el.innerHTML='<span>🏁 このステップで完了</span>';return;}
  el.className='nextstep';
  el.innerHTML=`<span class="nextstep-label">NEXT</span><span class="nextstep-emoji">${esc(next.emoji||'✅')}</span><span class="nextstep-name">次：${esc(next.name||'名前なしステップ')}</span><span class="nextstep-time">${esc(stepDurationLabel(next.sec))}</span>`;
}
function updateRemain(){
  if(!run)return;
  if(run.checklistMode){
    document.getElementById('runRemainLabel').textContent='☑ チェック';
    document.getElementById('runRemain').textContent=`${run.checklistDone.size} / ${run.r.steps.length}`;
    document.getElementById('runFinishLabel').textContent='🏁 終了';
    document.getElementById('runFinish').textContent=run.timerMode==='down'&&run.left===0?'時間です・いつでもOK':'いつでもOK';
    return;
  }
  if(run.microEntry){
    document.getElementById('runRemainLabel').textContent='⚡ 助走';
    document.getElementById('runRemain').textContent=`あと${run.left}秒`;
    document.getElementById('runFinishLabel').textContent='🌱 合格';
    document.getElementById('runFinish').textContent='10秒でOK';
    return;
  }
  if(run.timerMode==='up'){
    document.getElementById('runRemainLabel').textContent='⏱ モード';
    document.getElementById('runRemain').textContent='実時間計測中';
    document.getElementById('runFinishLabel').textContent='➡️ 進行';
    document.getElementById('runFinish').textContent='手動で次へ';
    return;
  }
  document.getElementById('runRemainLabel').textContent='⏱ 残り';
  document.getElementById('runFinishLabel').textContent='🏁 終了予定';
  const rest=run.r.steps.slice(run.idx+1).reduce((a,s)=>a+s.sec,0);
  const total=run.left+rest;
  const m=Math.ceil(total/60);
  document.getElementById('runRemain').textContent=`約${m}分`;
  const fin=new Date(Date.now()+total*1000);
  document.getElementById('runFinish').textContent=`${fin.getHours()}:${String(fin.getMinutes()).padStart(2,'0')}`;
}
function advanceRunClock(){
  if(!run||run.paused)return;
  const now=Date.now();
  const delta=Math.max(0,now-(run.lastTickAt||now));
  run.lastTickAt=now;
  run.stepElapsedMs=(run.stepElapsedMs||0)+delta;
  if(run.timerMode==='down')run.leftMs=Math.max(0,(run.leftMs||0)-delta);
  run.left=Math.max(0,Math.ceil((run.leftMs||0)/1000));
}
function updateRing(){
  const countUp=run.timerMode==='up';
  const targetSec=Math.max(1,Number(run.targetSec)||run.r.steps[run.idx].sec);
  const ratio=countUp?Math.min((run.stepElapsedMs||0)/(targetSec*1000),1):Math.max(0,(run.leftMs||0)/(targetSec*1000));
  document.getElementById('ringFg').style.strokeDashoffset=CIRC*(1-ratio);
  const shown=countUp?Math.floor((run.stepElapsedMs||0)/1000):run.left;
  const m=Math.floor(shown/60),ss=shown%60;
  document.getElementById('runTime').textContent=`${m}:${String(ss).padStart(2,'0')}`;
  document.querySelector('.ringwrap').classList.toggle('countup',countUp);
}
function tick(){
  if(!run||run.paused)return;
  const previousLeft=run.left;
  advanceRunClock();
  if(run.checklistMode){
    if(run.timerMode==='down'&&run.leftMs<=0&&!run.checklistTimeUp){
      run.checklistTimeUp=true;beep(880,.25);speak('時間です。チェックを続けるか、終了を押してください。');toast('⏰ 時間です。終了はいつでも押せます');
    }
    updateRing();updateRemain();return;
  }
  const s=run.r.steps[run.idx];
  const elapsed=Math.floor((run.stepElapsedMs||0)/1000);
  // 半分経過アナウンス（短いステップも含め、1回だけ）
  let halfAnnouncedNow=false;
  if(run.timerMode==='down'&&!run.stepSpeechActive&&!run.halfDone&&run.leftMs>0&&run.leftMs<=(Number(run.targetSec)||s.sec)*500){
    run.halfDone=true;
    // バックグラウンド復帰や長い開始案内の後に、古い半分通知を追いかけない。
    if(timerHalfSeconds(Number(run.targetSec)||s.sec).includes(run.left)){
      const active=run,index=run.idx;
      run.halfSpeechActive=true;halfAnnouncedNow=true;
      speak(`${s.name}。あと${timerDurationSpeech(run.left)}です。`,()=>{if(run===active&&run.idx===index)run.halfSpeechActive=false;});
    }
  }
  // ラスト10秒は数字を読み上げ、効果音も重ねる（3秒前からは強め）
  if(run.timerMode==='down'&&run.left!==previousLeft&&run.left<=10&&run.left>0){
    // 半分案内は最後まで読み、終わった次の秒から数字に戻る
    if(!halfAnnouncedNow&&!run.halfSpeechActive&&!run.stepSpeechActive)speak(TIMER_COUNTDOWN_JA[run.left]);
    if(run.left<=3)beep(1175,.09,'square',.14);
    else sfxTick();
  }
  // 経過がわかる定期音（読み上げとは別のやわらかい音）
  else{
    const p=D.settings.tickPattern||'none';
    const iv=p==='min'?60:p==='30s'?30:p==='10s'?10:0;
    if(iv&&Math.floor(elapsed/iv)>Math.floor((run.lastSignalElapsed||0)/iv))beep(660,.12,'sine',.09);
  }
  run.lastSignalElapsed=elapsed;
  repeatCurrentSpeech();
  if(run.timerMode==='down'&&run.leftMs<=0){
    if(run.microEntry){speak('10秒できた！');completeMicroEntry();}
    else{
      if(run.idx<run.r.steps.length-1)speak('時間です！');
      doneStep(true);
    }
    return;
  }
  updateRing();updateRemain();
}
function updateVoiceRepeatUi(){
  const btn=document.getElementById('btnVoiceRepeat');if(!btn)return;
  const on=!!(run&&run.repeatSpeech);
  btn.classList.toggle('on',on);btn.setAttribute('aria-pressed',String(on));
  btn.textContent=`🔁 読み上げリピート ${on?'ON':'OFF'}`;
  btn.disabled=!!(run&&run.muted);
}
function updateRunMuteUi(){
  const muted=!!(run&&run.muted);
  for(const id of ['btnRunMute','btnRunMuteBottom']){
    const btn=document.getElementById(id);if(!btn)continue;
    btn.classList.toggle('on',muted);btn.setAttribute('aria-pressed',String(muted));
    btn.textContent=muted?'🔇 消音中 · 解除':'🔊 音声・効果音 ON';
    btn.setAttribute('aria-label',muted?'消音を解除する':'読み上げと効果音をすべて消音する');
  }
  updateVoiceRepeatUi();
  const replay=document.getElementById('btnRunSpeakAgain');if(replay)replay.disabled=!run||run.paused||run.muted||run.checklistMode;
}
function toggleRunMute(){
  if(!run)return;
  run.muted=!run.muted;D.settings.timerMuted=run.muted;
  if(run.muted){cancelRunAudio();stopTimerAudio();run.halfSpeechActive=false;run.stepSpeechActive=false;}
  else if(run.speechMode==='audio'&&!run.audioError)updateRunSpeechUi();
  run.repeatLastAt=Date.now();
  save();updateRunMuteUi();
  toast(run.muted?'🔇 消音中：画面だけで続けられます':'🔊 消音を解除しました');
}
function repeatCurrentSpeech(force=false){
  if(!run||run.muted||!run.repeatSpeech||run.paused||!run.repeatText)return;
  if(run.timerMode==='down'&&(run.left<=10||run.halfSpeechActive))return;
  const now=Date.now();if(!force&&now-(run.repeatLastAt||0)<12000)return;
  if(isSpeechBusy())return;
  run.repeatLastAt=now;speak(run.repeatText);
}
function toggleVoiceRepeat(){
  if(!run||run.muted)return;
  run.repeatSpeech=!run.repeatSpeech;D.settings.repeatSpeech=run.repeatSpeech;save();updateVoiceRepeatUi();
  if(run.repeatSpeech){run.repeatLastAt=0;repeatCurrentSpeech(true);toast('🔁 読み上げリピート ON');}
  else{if(!run.stepSpeechActive){stopSpeech();run.halfSpeechActive=false;}toast('🔁 読み上げリピート OFF');}
}
function updateTimerModeUi(){
  if(!run)return;
  const countUp=run.timerMode==='up';
  const checklist=!!run.checklistMode;
  document.getElementById('run').classList.toggle('checklist-mode',checklist);
  for(const [id,on] of [['btnRunTimer',!checklist],['btnRunChecklist',checklist]]){
    const btn=document.getElementById(id);btn.classList.toggle('on',on);btn.setAttribute('aria-pressed',String(on));btn.disabled=!run.ready||run.microEntry||run.source!=='normal';
  }
  const close=document.getElementById('runClose');resetTwoTap(close);close.textContent=checklist?'🏁 終了':'✕ 中断';
  document.getElementById('checklistMinutesField').style.display=checklist&&!countUp?'flex':'none';
  document.getElementById('checklistMinutes').disabled=!run.ready;
  const down=document.getElementById('btnModeDown'),up=document.getElementById('btnModeUp');
  up.textContent=checklist?'⏱ カウントアップ':'⏱ 実時間計測';
  down.disabled=!!run.microEntry;up.disabled=!!run.microEntry;
  document.getElementById('btnSkipStep').disabled=!!run.microEntry||run.ready;
  document.getElementById('btnDoneStep').disabled=run.ready;
  down.classList.toggle('on',!countUp);up.classList.toggle('on',countUp);
  down.setAttribute('aria-pressed',String(!countUp));up.setAttribute('aria-pressed',String(countUp));
  document.getElementById('btnDoneStep').textContent=run.microEntry?'⚡ 入口できた':countUp?'✅ 次のステップへ':'✅ できた！';
  document.getElementById('countUpStepTools').style.display=run.microEntry?'none':'block';
  document.getElementById('btnRunSpeakAgain').disabled=run.paused||run.muted||checklist;
}
function setTimerMode(mode){
  if(!run||run.microEntry||!['down','up'].includes(mode)||run.timerMode===mode)return;
  cancelRunAudio();
  advanceRunClock();
  run.timerMode=mode;run.lastTickAt=Date.now();
  if(mode==='up')run.usedCountUp=true;
  updateTimerModeUi();updateRing();updateRemain();
  if(run.speechMode==='audio'&&!run.audioError){
    if(run.ready||run.muted)updateRunSpeechUi();
    else prepareRunAudio();
  }
  toast(run.checklistMode?(mode==='up'?'⏱ カウントアップで計測します':'⌛ 指定した時間でカウントダウンします'):mode==='up'?'⏱ 実時間計測：自動では次に進みません':'⌛ カウントダウンに戻しました');
}
function playRun(){
  const starting=run.ready;
  run.ready=false;run.paused=false;run.lastTickAt=Date.now();
  if(starting){
    run.startedAt=run.lastTickAt;run.repeatLastAt=run.startedAt;
    run.journeyId=claimJourneyForStart(run.r.id,run.pendingJourneyId);
  }
  document.getElementById('btnPause').textContent='⏸ 一時停止';
  updateTimerModeUi();
  if(starting){
    beep(660,.1);
    if(run.checklistMode){renderRoutineChecklist();speak(`${run.r.name}。チェックリストを始めます。`);return;}
    slamIn();
  }
  if(!run.checklistMode)speakCurrentRunStep();
}
function togglePause(){
  if(!run)return;
  if(run.paused){
    if(run.speechMode==='audio'&&!run.muted&&!run.audioError)prepareRunAudio(true);
    else playRun();
    return;
  }
  advanceRunClock();run.paused=true;
  document.getElementById('btnPause').textContent='▶ 再開';
  cancelRunAudio();stopSpeech();run.halfSpeechActive=false;run.stepSpeechActive=false;
  updateTimerModeUi();
}
function skipStep(){
  run.skips++;D.combo=0;renderCombo();
  nextStep('skipped');
}
function xpPop(gain,label,points=0){
  const p=document.createElement('div');p.className='xppop';
  p.textContent=(label?label+' ':'')+`+${gain}XP${points?` / +${points}pt`:''}!!`;
  document.body.appendChild(p);setTimeout(()=>p.remove(),700);
}
function pointPop(gain,label){
  const p=document.createElement('div');p.className='xppop';
  p.textContent=(label?label+' ':'')+`+${gain}pt!!`;
  document.body.appendChild(p);setTimeout(()=>p.remove(),700);
}
function doneStep(auto=false){
  if(run&&run.microEntry){completeMicroEntry();return;}
  D.combo=(D.combo||0)+1;
  const base=10,comboBonus=Math.min(D.combo-1,5)*2;
  let gain=base+comboBonus;
  sfxDone();burst();
  // 可変比率ボーナス（画面は挟まずXPポップで即表示）
  const roll=Math.random();
  let label='';
  if(roll<0.08){gain*=5;label='🎰×5';sfxJackpot();}
  else if(roll<0.20){gain*=2;label='✨×2';beep(1319,.12,'square',.13);}
  D.xp+=gain;run.xp=(run.xp||0)+gain;
  const step=run.r.steps[run.idx],pointGain=awardRewardPoints(10,`step:${run.startedAt}:${step.id}`,`ルーチンステップ：${step.name}`);
  renderCombo(gain);xpPop(gain,label,pointGain);
  save();
  nextStep('done',auto); // 待たずに即スパーン！
}
function finishAll(){
  if(!run)return;
  if(run.ready){toast('▶ 再生を押してから始めよう');return;}
  if(run.microEntry){completeMicroEntry();return;}
  recordCurrentStep('done');
  for(let i=run.idx+1;i<run.r.steps.length;i++){
    const s=run.r.steps[i];
    run.stepRecords.push({stepId:s.id,name:s.name,actualSec:0,plannedSec:s.sec,mode:'skipped',outcome:'skipped'});
  }
  run.skips+=run.r.steps.length-1-run.idx;
  D.combo=0;
  finishRun();
}
function renderCombo(gain){
  const c=document.getElementById('combo');
  c.textContent=(D.combo>1?`🔥 ${D.combo} COMBO! `:'')+(gain?`+${gain}XP`:'');
}
function jackpot(t,sub){ // ※現在未使用（ボーナス画面廃止）
  sfxJackpot();burst(true);
  document.getElementById('jpText').textContent=t;
  document.getElementById('jpSub').textContent=sub;
  const j=document.getElementById('jackpot');j.classList.add('show');
  setTimeout(()=>j.classList.remove('show'),1100);
}
function sendNotion(log){
  const url=(D.settings.webhook||'').trim();
  if(!url)return;
  Promise.resolve().then(()=>fetch(rvtGasURL(url),{method:'POST',headers:{'Content-Type':'text/plain'},body:JSON.stringify(log)}))
    .then(()=>toast('📓 Notionに記録しました'))
    .catch(()=>toast('⚠️ Notion送信に失敗（URL/GASを確認）'));
}
function recordCurrentStep(outcome){
  if(!run||run.currentRecorded)return;
  advanceRunClock();
  const s=run.r.steps[run.idx];
  run.stepRecords.push({stepId:s.id,name:s.name,actualSec:Math.max(0,Math.round((run.stepElapsedMs||0)/1000)),plannedSec:s.sec,mode:run.usedCountUp?'countup':'countdown',outcome});
  run.currentRecorded=true;
}
function addRoutineRunLog(active,options={}){
  if(!active||!active.r)return null;
  const endedAt=Math.max(0,Number(options.endedAt)||Date.now()),steps=Array.isArray(active.stepRecords)?active.stepRecords.map(x=>Object.assign({},x)):[];
  const current=active.r.steps&&active.r.steps[active.idx],status=options.status==='interrupted'?'interrupted':'completed';
  const done=options.done===undefined?steps.filter(step=>step.outcome==='done').length:Math.max(0,Number(options.done)||0);
  const total=options.total===undefined?(active.r.steps||[]).length:Math.max(0,Number(options.total)||0);
  const entry=normalizeRoutineRunLog({id:uid(),routineId:active.r.id,routineName:active.r.name,startedAt:active.startedAt,endedAt,durationSec:Math.max(0,Math.round((endedAt-active.startedAt)/1000)),status,endType:options.endType||status,done,total,skips:active.skips,stepIndex:active.idx,stepName:current?current.name:'',currentStepSec:active.currentRecorded?0:Math.max(0,Math.round((active.stepElapsedMs||0)/1000)),stepTimes:steps,source:active.source||'normal',microEntry:!!options.microEntry,updatedAt:endedAt});
  D.routineRunLogs.unshift(entry);if(D.routineRunLogs.length>2000)D.routineRunLogs.length=2000;
  return entry;
}
function nextStep(outcome,auto=false){
  recordCurrentStep(outcome);
  if(run.idx<run.r.steps.length-1){run.idx++;loadStep(true);}
  else finishRun(auto);
}
function runCompletionSpeech(routineName,perfect){
  return perfect?`${routineName}、完了しました！パーフェクト完走です！ボーナス30XPです！`:`${routineName}、完了しました！おつかれさまでした！`;
}
function finishRun(autoCompleted=false){
  clearInterval(timer);timer=null;
  const r=run.r,skips=run.skips;
  const doneCount=r.steps.length-skips;
  const perfect=skips===0;
  const bonus=perfect?30:0;
  D.xp+=bonus;
  const endedAt=Date.now();r.lastRun=endedAt;
  const durationSec=Math.round((endedAt-run.startedAt)/1000),runLog=addRoutineRunLog(run,{endedAt,status:'completed',endType:autoCompleted?'auto':'manual',done:doneCount,total:r.steps.length});
  const log={date:today(),time:new Date(endedAt).toTimeString().slice(0,5),routine:r.name,done:doneCount,total:r.steps.length,skips,durationMin:Math.round(durationSec/60),durationSec,startedAt:run.startedAt,completedAt:endedAt,completionType:autoCompleted?'auto':'manual',runLogId:runLog&&runLog.id,stepTimes:run.stepRecords.map(x=>Object.assign({},x))};
  D.logs.unshift(log);
  if(D.logs.length>500)D.logs.length=500;
  markJourneyComplete(run.journeyId);
  save();
  sendNotion(log);
  logRecordToCalendar(runLog);
  sfxJackpot();burst(true);
  const completionSpeech=runCompletionSpeech(r.name,perfect);
  if(!run.muted){
    if(autoCompleted)speakLater(completionSpeech,300);
    else speak(completionSpeech);
  }
  const xpGained=(run.xp||0)+bonus;
  showResult({log,perfect,bonus,xpGained,durSec:durationSec});
}

let resCountTimer=null;
function showResult({log,perfect,bonus,xpGained,durSec}){
  setRunScreenActive(false);
  run=null;
  document.getElementById('resTitle').textContent=perfect?'💎 PERFECT!!':'🎉 CLEAR!!';
  document.getElementById('resName').textContent=`${log.routine}`;
  document.getElementById('resSteps').textContent=`${log.done}/${log.total}`;
  document.getElementById('resXp').textContent=`+${xpGained}`;
  document.getElementById('resTime').textContent=durSec<60?`${durSec}秒`:`${Math.round(durSec/60)}分`;
  document.getElementById('resLevel').textContent=levelInfo().level;
  document.getElementById('resStreak').textContent=streak();
  document.getElementById('resTotal').textContent=D.logs.length;
  document.getElementById('resSub').textContent=perfect?`ノースキップ完走ボーナス +${bonus}XP！`:(log.skips?`⏭ スキップ ${log.skips}件`:'');
  document.getElementById('result').classList.add('show');
  // 20秒カウントダウンで自動ホーム
  let left=20;
  document.getElementById('resCount').textContent=left;
  clearInterval(resCountTimer);
  resCountTimer=setInterval(()=>{
    left--;
    document.getElementById('resCount').textContent=left;
    if(left<=0)closeResult();
  },1000);
}
function closeResult(){
  clearInterval(resCountTimer);resCountTimer=null;
  document.getElementById('result').classList.remove('show');
  renderHome();
}
function stopRun(saved=false){
  if(!run)return;
  if(run.ready){
    stopSpeech();clearInterval(timer);timer=null;setRunScreenActive(false);run=null;renderHome();return;
  }
  advanceRunClock();const stopped=run,now=Date.now();
  const runLog=addRoutineRunLog(stopped,{endedAt:now,status:'interrupted',endType:saved?'saved':'interrupted'});
  const log=normalizeJourneyLog({id:uid(),at:now,updatedAt:now,type:'stopped',choice:saved?'saved':'stopped',routineId:stopped.r.id,routineName:stopped.r.name,stepIndex:stopped.idx,stepRecords:stopped.stepRecords.map(x=>Object.assign({},x)),skips:stopped.skips,elapsedSec:Math.max(0,Math.round((now-stopped.startedAt)/1000)),parentJourneyId:stopped.journeyId||''});
  D.journeyLogs.unshift(log);save();
  logRecordToCalendar(runLog);
  clearInterval(timer);timer=null;stopSpeech();
  setRunScreenActive(false);run=null;renderHome();
  toast(saved?'💾 ここまでを保存しました。「続きから」で再開できます':'🌱 止まったところも保存したよ。できた分は消えない');
}
function endRun(){stopRun(false);}
function saveAndEndRun(){stopRun(true);}
