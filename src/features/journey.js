/* ============ GENTLE START / RETURN ============ */
let rescueState=null;
function latestUnresolvedJourney(){
  return liveLogs(D.journeyLogs).filter(x=>!x.returnedAt&&!x.completedAt&&!['dismissed','superseded'].includes(x.choice)&&(x.type==='stopped'||x.choice==='postpone'||x.choice==='rest')).sort((a,b)=>(b.updatedAt||b.at)-(a.updatedAt||a.at))[0]||null;
}
function rescueAdvice(){
  const hour=new Date().getHours();
  if(hour>=22||hour<5)return'眠い時間なら、意志の弱さじゃなくて電池の残量かも。今日は最初の1個で十分。';
  return'やる気が足りないんじゃなくて、入口がちょっと大きいだけかも。いちばん小さい入口にしよう。なんとかなると思うよ。';
}
function openRescue(routineId){
  const routine=D.routines.find(r=>r.id===routineId);if(!routine)return;
  if(!routine.steps||!routine.steps.length){toast('🧩 まずステップを1個だけ追加してね');return;}
  const now=Date.now();for(const old of liveLogs(D.journeyLogs)){if(old.routineId===routine.id&&!old.returnedAt&&!old.completedAt&&!['dismissed','superseded'].includes(old.choice)){old.choice='superseded';old.updatedAt=now;}}
  const log=normalizeJourneyLog({id:uid(),at:now,updatedAt:now,type:'support',choice:'',routineId:routine.id,routineName:routine.name});D.journeyLogs.unshift(log);save();
  rescueState={mode:'choose',routineId:routine.id,logId:log.id};renderRescueSheet();document.getElementById('rescueModal').classList.add('show');sfxSlam();
}
function renderRescueSheet(){
  const sheet=document.getElementById('rescueSheet');if(!sheet||!rescueState)return;
  if(rescueState.mode==='micro-win'){
    sheet.innerHTML=`<div class="micro-win"><div class="micro-badge">ENTRY BREAK!!</div><div class="rescue-title">10秒、できた！</div><p class="rescue-copy">入口はもう突破したよ。ここで終えても成功。このまま行けそうなら、勢いを借りよう。</p><div class="rescue-actions"><button class="btn btn-p" type="button" data-action-click="continueMicroRun-dd841c1e">▶ このまま続ける</button><button class="btn btn-g" type="button" data-action-click="finishMicroRun-de589fc8">🌱 今日はここまで</button></div></div>`;return;
  }
  const routine=D.routines.find(r=>r.id===rescueState.routineId);if(!routine)return;
  sheet.innerHTML=`<div class="rescue-kicker">🛟 START RESCUE</div><div class="rescue-title">重いって気づけた。それも攻略データ。</div><p class="rescue-copy">${esc(rescueAdvice())}</p><div class="rescue-routine"><span>${esc(routine.emoji||'📝')}</span><span>${esc(routine.name)}</span></div><div class="rescue-actions"><button class="btn btn-p" type="button" data-action-click="startFromRescue-2ee17f29">⚡ 10秒だけ</button><button class="btn btn-c" type="button" data-action-click="startFromRescue-46b71914">▶ そのまま開始</button><button class="btn btn-g" type="button" data-action-click="postponeFromRescue-2b11c329">🕰 15分後</button><button class="btn btn-g" type="button" data-action-click="postponeFromRescue-a85ceb80">🌙 今日は休む</button></div><button class="rescue-close" type="button" data-action-click="closeRescue-8fa368b1">いまは閉じる</button>`;
}
function closeRescue(){
  if(rescueState&&rescueState.mode==='micro-win')return;
  if(rescueState&&rescueState.logId){const log=D.journeyLogs.find(x=>x.id===rescueState.logId);if(log&&!log.choice){log.choice='dismissed';log.updatedAt=Date.now();save();}}
  rescueState=null;document.getElementById('rescueModal').classList.remove('show');
}
function startFromRescue(micro){
  if(!rescueState)return;const routineId=rescueState.routineId,log=D.journeyLogs.find(x=>x.id===rescueState.logId),logId=rescueState.logId;
  if(log){log.choice=micro?'micro':'start';log.startedAt=Date.now();log.updatedAt=log.startedAt;save();}
  rescueState=null;document.getElementById('rescueModal').classList.remove('show');startRun(routineId,{micro,journeyId:logId,source:'support'});
}
function restUntilTomorrow(){const d=new Date();d.setDate(d.getDate()+1);d.setHours(9,0,0,0);return d.getTime();}
function postponeFromRescue(minutes){
  if(!rescueState)return;const log=D.journeyLogs.find(x=>x.id===rescueState.logId),dueAt=minutes?Date.now()+minutes*60000:restUntilTomorrow();
  if(log){log.choice=minutes?'postpone':'rest';log.dueAt=dueAt;log.updatedAt=Date.now();save();}
  rescueState=null;document.getElementById('rescueModal').classList.remove('show');showScreen('scr-home');renderJourneyCard();toast(minutes?`🕰 ${minutes}分後を目安に、ホームに残しておくね`:'🌙 今日は休む作戦。明日また会おう');
}
function journeyTimeLabel(stamp){const ms=stamp-Date.now();if(ms>0&&ms<3600000)return`あと${Math.max(1,Math.ceil(ms/60000))}分`;const d=new Date(stamp);return`${d.getMonth()+1}/${d.getDate()} ${String(d.getHours()).padStart(2,'0')}:${String(d.getMinutes()).padStart(2,'0')}`;}
function renderJourneyCard(){
  const el=document.getElementById('journeyCard');if(!el)return;const log=latestUnresolvedJourney();
  if(!log){el.hidden=true;el.innerHTML='';return;}el.hidden=false;const due=!log.dueAt||log.dueAt<=Date.now();el.classList.toggle('due',due);
  if(log.type==='stopped'&&!due)el.innerHTML=`<div class="journey-title">🫧 いまは休む作戦</div><div class="journey-copy">${esc(log.routineName||'ルーチン')}の続き・${journeyTimeLabel(log.dueAt)}</div><div class="journey-actions"><button class="btn btn-p btn-sm" type="button" data-action-click="resumeJourney-f8f70596" data-action-click-args="${actionArgs(log.id)}">▶ 今なら続ける</button><button class="btn btn-g btn-sm" type="button" data-action-click="dismissJourney-7a5ea466" data-action-click-args="${actionArgs(log.id)}">再開しない</button></div>`;
  else if(log.type==='stopped'&&log.choice==='saved')el.innerHTML=`<div class="journey-title">💾 途中保存できています</div><div class="journey-copy">${esc(log.routineName||'ルーチン')}の保存したステップを、最初から再開できるよ。</div><div class="journey-actions"><button class="btn btn-p btn-sm" type="button" data-action-click="resumeJourney-f8f70596" data-action-click-args="${actionArgs(log.id)}">▶ 続きから</button><button class="btn btn-g btn-sm" type="button" data-action-click="dismissJourney-7a5ea466" data-action-click-args="${actionArgs(log.id)}">再開しない</button></div>`;
  else if(log.type==='stopped')el.innerHTML=`<div class="journey-title">🌱 止まったところも消えてない</div><div class="journey-copy">${esc(log.routineName||'ルーチン')}の止まったステップを、最初から再開できるよ。</div><div class="journey-actions"><button class="btn btn-p btn-sm" type="button" data-action-click="resumeJourney-f8f70596" data-action-click-args="${actionArgs(log.id)}">▶ 続きから</button><button class="btn btn-g btn-sm" type="button" data-action-click="dismissJourney-7a5ea466" data-action-click-args="${actionArgs(log.id)}">再開しない</button></div>`;
  else el.innerHTML=`<div class="journey-title">${due?'🔔 戻りどきが来たよ':'🫧 休むのも作戦'}</div><div class="journey-copy">${esc(log.routineName||'ルーチン')}・${journeyTimeLabel(log.dueAt)}</div><div class="journey-actions"><button class="btn btn-p btn-sm" type="button" data-action-click="resumeJourney-d6554997" data-action-click-args="${actionArgs(log.id)}">${due?'⚡ 10秒だけ':'▶ 今なら10秒'}</button><button class="btn btn-g btn-sm" type="button" data-action-click="dismissJourney-7a5ea466" data-action-click-args="${actionArgs(log.id)}">再開しない</button></div>`;
}
function dismissJourney(id){
  const log=D.journeyLogs.find(x=>x.id===id&&!x.deletedAt);if(!log)return;
  const now=Date.now();
  for(const pending of liveLogs(D.journeyLogs)){
    if(pending.routineId===log.routineId&&!pending.returnedAt&&!pending.completedAt&&!['dismissed','superseded'].includes(pending.choice)){
      pending.choice='dismissed';pending.updatedAt=now;
    }
  }
  save();renderJourneyCard();toast('再開案内を閉じました。ここまでの記録は残ります');
}
function resumeJourney(id,micro=false){
  const log=D.journeyLogs.find(x=>x.id===id);if(!log)return;
  if(!D.routines.some(r=>r.id===log.routineId)){log.choice='dismissed';log.updatedAt=Date.now();save();renderJourneyCard();toast('🫧 このルーチンはもうないので、戻るカードをしまいました');return;}
  const options={journeyId:log.id,source:'return',micro:!!micro};
  if(log.type==='stopped'){options.startIndex=Math.max(0,Number(log.stepIndex)||0);options.stepRecords=(log.stepRecords||[]).map(x=>Object.assign({},x));options.skips=Number(log.skips)||0;}
  startRun(log.routineId,options);
}
function claimJourneyForStart(routineId,requestedId){
  const now=Date.now();let log=requestedId&&D.journeyLogs.find(x=>x.id===requestedId);
  if(!log)log=liveLogs(D.journeyLogs).filter(x=>x.routineId===routineId&&!x.returnedAt&&!x.completedAt&&!['dismissed','superseded'].includes(x.choice)&&now-(x.updatedAt||x.at)<7*864e5).sort((a,b)=>(b.updatedAt||b.at)-(a.updatedAt||a.at))[0];
  if(!log)return'';log.returnedAt=now;log.updatedAt=now;save();return log.id;
}
function markJourneyComplete(id){const log=id&&D.journeyLogs.find(x=>x.id===id);if(log){log.completedAt=Date.now();log.updatedAt=log.completedAt;save();}}
function completeMicroEntry(){
  if(!run||!run.microEntry||run.microEntryDone)return;
  advanceRunClock();run.microEntryDone=true;run.paused=true;D.xp+=3;run.xp=(run.xp||0)+3;
  const pointGain=awardRewardPoints(3,`micro:${run.startedAt}:${run.r.id}`,'10秒の入口突破');
  const log=run.journeyId&&D.journeyLogs.find(x=>x.id===run.journeyId);if(log){log.entryClearedAt=Date.now();log.updatedAt=log.entryClearedAt;}
  save();renderCombo(3);xpPop(3,'⚡入口突破',pointGain);showMicroWin();
}
function showMicroWin(){if(!run)return;rescueState={mode:'micro-win'};renderRescueSheet();document.getElementById('rescueModal').classList.add('show');sfxJackpot();burst();}
function continueMicroRun(){if(!run)return;document.getElementById('rescueModal').classList.remove('show');rescueState=null;run.microEntry=false;run.microEntryDone=false;run.paused=false;loadStep(true);toast('🔥 その勢い、借りていこう！');}
function finishMicroRun(){
  if(!run)return;advanceRunClock();const stopped=run,journeyId=run.journeyId,endedAt=Date.now();
  document.getElementById('rescueModal').classList.remove('show');rescueState=null;clearInterval(timer);timer=null;stopSpeech();
  const runLog=addRoutineRunLog(stopped,{endedAt,status:'completed',endType:'manual',microEntry:true,done:0,total:0});
  const log=journeyId&&D.journeyLogs.find(x=>x.id===journeyId);if(log){log.tinyEndedAt=endedAt;log.updatedAt=endedAt;}save();
  logRecordToCalendar(runLog);
  setRunScreenActive(false);run=null;renderHome();jackpot('ENTRY CLEAR!!','10秒の入口突破 +3XP');toast('🌱 今日はここまでで成功。ちゃんと記録したよ');
}
/* confirm代替：2度押し確認（アプリ内ビューはダイアログ不可のため） */
function resetTwoTap(btn){
  if(!btn)return;clearTimeout(+btn.dataset.tm);
  if(btn.dataset.twoTapHtml!==undefined)btn.innerHTML=btn.dataset.twoTapHtml;
  if(btn.dataset.twoTapAria==='__none__')btn.removeAttribute('aria-label');else if(btn.dataset.twoTapAria!==undefined)btn.setAttribute('aria-label',btn.dataset.twoTapAria);
  btn.style.background=btn.dataset.twoTapBackground||'';btn.style.color=btn.dataset.twoTapColor||'';
  for(const key of ['armed','tm','twoTapHtml','twoTapAria','twoTapBackground','twoTapColor'])delete btn.dataset[key];
}
function twoTap(btn,confirmLabel,fn,timeoutMs=2500){
  if(btn.dataset.armed){resetTwoTap(btn);fn();return;}
  btn.dataset.armed='1';btn.dataset.twoTapHtml=btn.innerHTML;btn.dataset.twoTapAria=btn.hasAttribute('aria-label')?(btn.getAttribute('aria-label')||''):'__none__';
  btn.dataset.twoTapBackground=btn.style.background||'';btn.dataset.twoTapColor=btn.style.color||'';
  const context=btn.dataset.twoTapAria&&btn.dataset.twoTapAria!=='__none__'?btn.dataset.twoTapAria+'。':'';
  btn.innerHTML=confirmLabel;btn.setAttribute('aria-label',context+confirmLabel);btn.style.background='var(--pink)';btn.style.color='#fff';
  btn.dataset.tm=setTimeout(()=>resetTwoTap(btn),timeoutMs);
}
/* 🔗共有ステップ：同じsharedIdを持つ全ステップに編集を伝播 */
function syncShared(s){
  if(!s.sharedId)return;
  for(const rt of D.routines)for(const t of rt.steps){
    if(t.sharedId===s.sharedId&&t.id!==s.id){
      t.name=s.name;t.emoji=s.emoji;t.sec=s.sec;t.memo=s.memo||'';t.texts=[...s.texts];t.checklist=(s.checklist||[]).map(c=>({t:c.t}));
    }
  }
}
