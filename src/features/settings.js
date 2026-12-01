/* ============ SETTINGS / CSV ============ */
function renderSet(){
  renderApiUsage();
  renderYouTubeAudio();
  document.getElementById('setRate').value=D.settings.rate;
  document.getElementById('setVoiceVolume').value=D.settings.voiceVolume;
  document.getElementById('setSfxVolume').value=D.settings.sfxVolume;
  document.getElementById('setMoti').checked=D.settings.moti;
  document.getElementById('setSound').checked=D.settings.sound;
  document.getElementById('setTick').value=D.settings.tickPattern||'none';
  document.getElementById('setCalLog').value=D.settings.calLog||'auto';
  setCalLogStatus(calLogMessage);
  document.getElementById('setSyncUrl').value=D.settings.syncUrl||'';
  document.getElementById('setSyncKey').value=D.settings.syncKey||'';
  document.getElementById('setAutoSync').checked=!!D.settings.autoSync;
  document.getElementById('setWebhook').value=D.settings.webhook||'';
  document.getElementById('setApiKey').value=D.settings.apiKey||'';
  document.getElementById('setAiModel').value='gpt-6.1-sol';
  document.getElementById('aiCommentPrompt').value=D.settings.aiCommentPrompt||DEFAULT_AI_COMMENT_PROMPT;
  document.getElementById('aiCommentDays').value=String(D.settings.aiCommentDays);
  document.getElementById('aiCommentMeals').checked=D.settings.aiCommentMeals;
  document.getElementById('aiCommentNotion').checked=D.settings.aiCommentNotion;
  document.getElementById('setNotionBridgeUrl').value=D.settings.notionBridgeUrl||'';
  document.getElementById('setNotionBridgeKey').value=D.settings.notionBridgeKey||'';
  document.getElementById('setMealWait').value=String(D.mealPrefs.defaultWaitSec||300);
  document.getElementById('setMealSpeak').checked=!!D.mealPrefs.speakOnWaitEnd;
  document.getElementById('setMealCsv').checked=!!D.mealPrefs.includeInChatGptCsv;
  document.getElementById('setMealCsvItems').checked=!!D.mealPrefs.csvIncludeItems;
  document.getElementById('setMealCsvNotes').checked=!!D.mealPrefs.csvIncludeNotes;
  document.getElementById('setMealTimeline').checked=!!D.mealPrefs.showTimelineDetail;
  document.getElementById('setMealUrges').checked=!!D.mealPrefs.csvIncludeUrges;
  document.getElementById('setMealStartTiming').checked=!!D.mealPrefs.askStartTiming;
}
function saveSettings(){
  try{for(const id of ['setSyncUrl','setWebhook']){const value=document.getElementById(id).value.trim();if(value)rvtGasURL(value);}}catch(error){toast(error.message);return false;}
  D.settings.calLog=document.getElementById('setCalLog').value;
  D.settings.syncUrl=document.getElementById('setSyncUrl').value.trim();
  D.settings.syncKey=document.getElementById('setSyncKey').value.trim();
  D.settings.autoSync=document.getElementById('setAutoSync').checked;
  D.settings.tickPattern=document.getElementById('setTick').value;
  try{setOpenAIKey(document.getElementById('setApiKey').value);}catch(error){toast(aiErrorMessage(error));return false;}
  D.settings.aiModel='gpt-6.1-sol';
  D.settings.webhook=document.getElementById('setWebhook').value.trim();
  D.settings.rate=Math.min(2,Math.max(.5,+document.getElementById('setRate').value||1));
  D.settings.voiceVolume=Math.min(1,Math.max(.1,+document.getElementById('setVoiceVolume').value||1));
  D.settings.sfxVolume=Math.min(1,Math.max(.1,+document.getElementById('setSfxVolume').value||.45));
  const motiChanged=D.settings.moti!==document.getElementById('setMoti').checked;
  D.settings.moti=document.getElementById('setMoti').checked;
  D.settings.sound=document.getElementById('setSound').checked;
  D.mealPrefs.defaultWaitSec=Number(document.getElementById('setMealWait').value)===600?600:300;
  D.mealPrefs.speakOnWaitEnd=document.getElementById('setMealSpeak').checked;
  D.mealPrefs.includeInChatGptCsv=document.getElementById('setMealCsv').checked;
  D.mealPrefs.csvIncludeItems=document.getElementById('setMealCsvItems').checked;
  D.mealPrefs.csvIncludeNotes=document.getElementById('setMealCsvNotes').checked;
  D.mealPrefs.showTimelineDetail=document.getElementById('setMealTimeline').checked;
  D.mealPrefs.csvIncludeUrges=document.getElementById('setMealUrges').checked;
  D.mealPrefs.askStartTiming=document.getElementById('setMealStartTiming').checked;
  D.mealPrefs.updatedAt=Date.now();
  save();
  if(motiChanged&&D.settings.youTubeAudio)refreshYouTubeAudio();
  return true;
}
const csvEsc=value=>{
  const s=String(value??'');
  return /[",\n\r]/.test(s)?'"'+s.replace(/"/g,'""')+'"':s;
};
const timelineCsvEsc=value=>{
  let s=String(value??'');
  if(/^[=+\-@]/.test(s))s="'"+s;
  return csvEsc(s);
};
function download(name,content,type='text/csv'){
  const blob=new Blob(['\uFEFF'+content],{type:type+';charset=utf-8'});
  const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;a.click();
  setTimeout(()=>URL.revokeObjectURL(a.href),5000);
}
function exportTexts(){
  let rows=['ルーチン名,ステップ名,テキスト'];
  for(const r of D.routines)for(const s of r.steps)for(const t of s.texts)
    rows.push([csvEsc(r.name),csvEsc(s.name),csvEsc(t)].join(','));
  for(const t of D.hitokoto)rows.push(['*','*',csvEsc(t)].join(','));
  download('読み上げテキスト.csv',rows.join('\n'));toast('📤 書き出しました');
}
function parseCSV(text){
  const rows=[];let row=[],cur='',q=false;
  for(let i=0;i<text.length;i++){
    const c=text[i];
    if(q){ if(c==='"'){ if(text[i+1]==='"'){cur+='"';i++;} else q=false; } else cur+=c; }
    else{
      if(c==='"')q=true;
      else if(c===','){row.push(cur);cur='';}
      else if(c==='\n'||c==='\r'){ if(c==='\r'&&text[i+1]==='\n')i++; row.push(cur);rows.push(row);row=[];cur=''; }
      else cur+=c;
    }
  }
  if(cur!==''||row.length){row.push(cur);rows.push(row);}
  return rows.filter(r=>r.some(c=>c.trim()!==''));
}
function importTexts(input){
  const f=input.files[0];if(!f)return;
  const rd=new FileReader();
  rd.onload=()=>{
    const rows=parseCSV(rd.result.replace(/^\uFEFF/,''));
    let added=0,newRoutines=0;
    for(const row of rows){
      const[rn,sn,tx]=row.map(c=>(c||'').trim());
      if(!tx||rn==='ルーチン名')continue;
      if(rn==='*'||sn==='*'){ if(!D.hitokoto.includes(tx)){D.hitokoto.push(tx);added++;} continue; }
      let r=D.routines.find(x=>x.name===rn);
      if(!r){r={id:uid(),name:rn,emoji:'📝',steps:[]};D.routines.push(r);newRoutines++;}
      let s=r.steps.find(x=>x.name===sn);
      if(!s){s={id:uid(),name:sn,emoji:'✅',sec:60,texts:[]};r.steps.push(s);}
      if(!s.texts.includes(tx)){s.texts.push(tx);added++;}
    }
    save();input.value='';
    toast(`📥 ${added}件のテキストを取り込みました${newRoutines?`（新ルーチン${newRoutines}件）`:''}`);
    renderHome();
  };
  rd.readAsText(f,'utf-8');
}
function exportLogs(){
  let rows=['日付,時刻,ルーチン,完了,合計,スキップ,実時間秒,ステップ実時間,状態,終了方法,開始日時,終了日時,終了時ステップ'];
  for(const g of [...liveLogs(D.routineRunLogs)].sort((a,b)=>(b.endedAt||0)-(a.endedAt||0))){
    const ended=new Date(g.endedAt||0),date=g.endedAt?localDateKey(ended):'',time=g.endedAt?ended.toTimeString().slice(0,5):'';
    const steps=(Array.isArray(g.stepTimes)?g.stepTimes:[]).map(s=>`${s.name}:${Math.max(0,Number(s.actualSec)||0)}秒${s.mode==='countup'?'(実時間計測)':''}`).join(' / ');
    const display=routineRunDisplay(g),status=g.endType==='saved'?'途中保存':g.status==='interrupted'?'中断':'完了',lastStep=g.stepName?`${g.stepName}${g.status==='interrupted'?`（${g.currentStepSec}秒地点）`:''}`:'';
    rows.push([date,time,csvEsc(g.routineName),g.done,g.total,g.skips,g.durationSec,csvEsc(steps),status,display.label,timelineDateTime(g.startedAt),timelineDateTime(g.endedAt),csvEsc(lastStep)].join(','));
  }
  download('ルーチンログ.csv',rows.join('\n'));toast('📤 書き出しました');
}
function exportHabitLogs(){
  let rows=['種類,日付,完了時刻,予定時刻,項目,状態,メモ'];
  for(const g of liveLogs(D.habitLogs).sort((a,b)=>(b.completedAt||0)-(a.completedAt||0)))rows.push(['毎日',g.date,g.time,g.slot||'',csvEsc(g.habitName||'削除済みの習慣'),'完了',csvEsc(g.memo||'')].join(','));
  for(const log of liveLogs(D.todayTaskLogs))rows.push(['今日だけ',log.date,log.time||'','',csvEsc(log.taskName||'削除済みの項目'),'完了',csvEsc(log.memo||'')].join(','));
  for(const task of D.todayTasks)if(!D.todayTaskLogs.some(g=>!g.deletedAt&&g.taskId===task.id&&g.date===task.date))rows.push(['今日だけ',task.date,'','',csvEsc(task.name),'未完了',''].join(','));
  download('チェックリストログ.csv',rows.join('\n'));toast('📤 チェックリストログを書き出しました');
}
function timelineDateTime(stamp,date='',time=''){
  const value=Number(stamp)||0;
  if(value>0){
    const d=new Date(value);
    if(Number.isFinite(d.getTime()))return `${localDateKey(d)} ${String(d.getHours()).padStart(2,'0')}:${String(d.getMinutes()).padStart(2,'0')}:${String(d.getSeconds()).padStart(2,'0')}`;
  }
  return `${date||''}${time?` ${time}`:''}`.trim();
}
function chatgptTimelineRows(includeMeals=!!(D.mealPrefs&&D.mealPrefs.includeInChatGptCsv)){
  const rows=[];
  for(const note of liveLogs(D.personalNotes)){
    const stamp=Number(note.createdAt)||0;
    rows.push({stamp,dateTime:timelineDateTime(stamp),type:'自由記述メモ',content:note.text||'',routine:note.routineName||'',step:note.stepName||'',detail:note.source==='run'?'ルーチン実行中':''});
  }
  for(const log of liveLogs(D.moodLogs)){
    const stamp=Number(log.createdAt)||0;
    const intensity=moodIntensity(log.intensity);
    rows.push({stamp,dateTime:timelineDateTime(stamp),type:'気分',content:`${log.emoji||''} ${log.label||'気分'}`.trim(),routine:'',step:'',detail:intensity===null?'':`強さ:${intensity}/10`,previousActivity:moodActivityLabel(log.previousActivity)});
  }
  for(const log of liveLogs(D.habitLogs)){
    const stamp=activityLogStamp(log);
    rows.push({stamp,dateTime:timelineDateTime(stamp,log.date,log.time),type:'チェック完了',content:log.habitName||'削除済みの項目',routine:'',step:'',detail:['毎日',log.slot?`予定:${log.slot}`:'',log.memo?`メモ:${log.memo}`:''].filter(Boolean).join('／')});
  }
  for(const log of liveLogs(D.todayTaskLogs)){
    const stamp=activityLogStamp(log);
    rows.push({stamp,dateTime:timelineDateTime(stamp,log.date,log.time),type:'チェック完了',content:log.taskName||'削除済みの項目',routine:'',step:'',detail:['今日だけ',log.memo?`メモ:${log.memo}`:''].filter(Boolean).join('／')});
  }
  for(const redemption of liveLogs(D.rewardRedemptions))rows.push({stamp:redemption.redeemedAt||0,dateTime:timelineDateTime(redemption.redeemedAt),type:'ごほうび交換',content:`${redemption.rewardEmoji||'🎁'} ${redemption.rewardName||'ごほうび'}`.trim(),routine:'',step:'',detail:`${Math.max(0,Number(redemption.cost)||0)}ポイント`});
  for(const log of liveLogs(D.stopwatchLogs)){
    const stamp=Number(log.startedAt)||0,end=Number(log.endedAt)||0;
    rows.push({stamp,dateTime:timelineDateTime(stamp),type:log.source==='lifelog'?'ライフログ':'1ボタン計測',content:log.label||'作業',routine:'',step:'',detail:`終了:${timelineDateTime(end)}・実時間:${Math.max(0,Number(log.durationSec)||0)}秒`});
  }
  for(const log of liveLogs(D.routineRunLogs)){
    const saved=log.endType==='saved',stamp=Number(log.endedAt)||0,display=routineRunDisplay(log),detail=[display.label,log.total>0?`${Number(log.done)||0}/${Number(log.total)||0}ステップ完了`:'',Number(log.skips)?`${Number(log.skips)}スキップ`:'',`開始:${timelineDateTime(log.startedAt)}`,`実時間${Math.max(0,Number(log.durationSec)||0)}秒`,log.status==='interrupted'&&log.stepName?`${saved?'保存':'中断'}地点:${log.stepName}（${log.currentStepSec}秒）`:log.microEntry?'10秒の入口まで':''].filter(Boolean).join('・');
    rows.push({stamp,dateTime:timelineDateTime(stamp),type:saved?'ルーチン途中保存':log.status==='interrupted'?'ルーチン中断':'ルーチン終了',content:log.routineName||'ルーチン',routine:log.routineName||'',step:log.status==='interrupted'?log.stepName||'':'',detail});
  }
  if(includeMeals)rows.push(...mealTimelineRows());
  return rows.sort((a,b)=>(a.stamp||0)-(b.stamp||0));
}
function buildChatGPTTimelineCsv(){
  const lines=['日時,種類,内容,ルーチン,ステップ,詳細,直前の行動'];
  for(const row of chatgptTimelineRows())lines.push([row.dateTime,row.type,row.content,row.routine,row.step,row.detail,row.previousActivity||''].map(timelineCsvEsc).join(','));
  return lines.join('\n');
}
function exportChatGPTTimeline(){
  download('routine_timeline.csv',buildChatGPTTimelineCsv());
  toast('🤖 ChatGPT用CSVを書き出しました');
}
function backupAll(){download('rvt_backup.json',JSON.stringify(rvtPublicData(D),null,1),'application/json');toast('💾 バックアップ完了（APIキー・合言葉・接続設定は除外）');}
function restoreAll(input){
  const f=input.files[0];if(!f)return;
  const rd=new FileReader();
  rd.onload=()=>{
    try{
      const next=rvtPrepareRestore(JSON.parse(rd.result.replace(/^\uFEFF/,'')),D);
      next.updatedAt=Date.now();localStorage.setItem(KEY,JSON.stringify(next));D=next;
      persistActiveStopwatch();clearMoodEntryDraft();save();stopMealWaitTimer();renderHome();renderQuickTimer();restoreMealState();toast('✅ 復元しました');
    }catch(e){toast('⚠️ 読み込みに失敗しました');}
    input.value='';
  };
  rd.readAsText(f,'utf-8');
}
function resetAll(){
  stopMealWaitTimer();stopMealSafetyTimer();clearInterval(boredomTimer);boredomTimer=null;clearMoodEntryDraft();D=seed();persistActiveStopwatch();boredomDraft={targetSec:10,mode:'general',finished:null};mealState.safetyView='idle';mealState.safetyFear=null;mealState.safetyDoneId=null;save();renderHome();renderQuickTimer();renderMealWaitBar(0);renderMealSafetyCard();toast('🧹 端末内データを初期化しました');
}

// ボタン押下：やわらかいポワン＋光の波紋。クリック成立時にバネで戻す
document.addEventListener('pointerdown',e=>{
  if(!e.target.closest('button'))return;
  poan(820,.13,.035);
  const fx=document.createElement('div');fx.className='tapfx';
  fx.style.left=e.clientX+'px';fx.style.top=e.clientY+'px';
  document.body.appendChild(fx);setTimeout(()=>fx.remove(),450);
},true);
document.addEventListener('click',e=>{
  const btn=e.target.closest('button');if(!btn)return;
  btn.classList.remove('tap-pop');void btn.offsetWidth;btn.classList.add('tap-pop');
  setTimeout(()=>btn.classList.remove('tap-pop'),320);
},true);
