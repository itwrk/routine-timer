function renderPersonalNotes(){
  const feed=document.getElementById('personalMemoFeed');
  if(!feed)return;
  feed.innerHTML='';
  const notes=liveLogs(D.personalNotes).sort((a,b)=>(b.createdAt||0)-(a.createdAt||0)).slice(0,3);
  for(const note of notes){
    const row=document.createElement('div');row.className='memo-post';
    const dt=new Date(note.createdAt||Date.now());
    const stamp=`${dt.getMonth()+1}/${dt.getDate()} ${String(dt.getHours()).padStart(2,'0')}:${String(dt.getMinutes()).padStart(2,'0')}`;
    const context=noteContextLabel(note);
    row.innerHTML=`<div class="memo-body">${context?`<span class="memo-context">▶ ${esc(context)}</span>`:''}${esc(note.text)}<time>${stamp}</time></div><button class="memo-del" title="削除">✕</button>`;
    row.querySelector('.memo-del').onclick=e=>twoTap(e.currentTarget,'削除？',()=>{
      tombstoneLog(D.personalNotes,note.id);save();renderPersonalNotes();renderActivityTimeline();toast('🗑 メモを削除しました');
    });
    feed.appendChild(row);
  }
}
function latestMoodLog(){
  return liveLogs(D.moodLogs).reduce((latest,log)=>(Number(log.createdAt)||0)>(Number(latest&&latest.createdAt)||0)?log:latest,null);
}
function renderMoodButtons(){
  const latest=latestMoodLog();
  const targets=[['moodButtons','moodLast'],['mealMoodButtons','mealMoodLast']];
  for(const[buttonsId,lastId]of targets){
    const el=document.getElementById(buttonsId),lastEl=document.getElementById(lastId);
    if(!el||!lastEl)continue;
    el.innerHTML='';
    const latestIntensity=moodIntensity(latest&&latest.intensity);
    lastEl.textContent=latest?`直近 ${activityTimeLabel(Number(latest.createdAt)||Date.now())} ${latest.emoji||'🌡️'} ${latest.label||'気分'}${latestIntensity===null?'':` ${latestIntensity}/10`}`:'';
    if(!D.moods.length)el.innerHTML='<span class="muted">「編集」から気分ボタンを追加できます。</span>';
    for(const mood of D.moods){
      const btn=document.createElement('button'),rating=pendingMoodId===mood.id;btn.type='button';btn.className='mood-btn'+(latest&&latest.moodId===mood.id?' last':'')+(rating?' rating':'');
      btn.dataset.moodId=mood.id;btn.textContent=`${mood.emoji||'🙂'} ${mood.label||'気分'}`;btn.title=`「${mood.label||'気分'}」の度合いを選ぶ`;btn.setAttribute('aria-label',`「${mood.label||'気分'}」の度合いを選ぶ`);btn.setAttribute('aria-expanded',rating?'true':'false');btn.setAttribute('aria-controls',buttonsId==='moodButtons'?'moodIntensityPicker':'mealMoodIntensityPicker');
      btn.onclick=()=>recordMood(mood);el.appendChild(btn);
    }
    if(buttonsId==='moodButtons'){
      const gamePage=activityPageForLabel('ゲーム'),activities=[],seen=new Set();
      const addActivity=(label,emoji,pageId='')=>{const key=String(label||'').trim().toLocaleLowerCase('ja-JP');if(!key||seen.has(key))return;seen.add(key);activities.push({label:String(label).trim(),emoji:emoji||activityPageDefaultEmoji(label),pageId});};
      addActivity('ゲーム','🎮',gamePage&&gamePage.id||'');
      for(const page of [...liveLogs(D.activityPages)].sort((a,b)=>(b.updatedAt||0)-(a.updatedAt||0)))addActivity(page.title,page.emoji,page.id);
      for(const activity of activities.slice(0,8)){
        const btn=document.createElement('button');btn.type='button';btn.className='mood-btn activity';btn.textContent=`${activity.emoji} ${activity.label}`;btn.title=`${activity.label}の活動ページを開く`;btn.setAttribute('aria-label',`${activity.label}の活動ページを開く`);btn.onclick=()=>openActivityPage(activity.label,activity.pageId,false);el.appendChild(btn);
      }
      const boredom=document.createElement('button');boredom.type='button';boredom.className='mood-btn boredom'+(homeBoredomOpen?' on':'');boredom.textContent='🧠 退屈';boredom.setAttribute('aria-expanded',homeBoredomOpen?'true':'false');boredom.setAttribute('aria-controls','moodBoredomPanel');boredom.onclick=toggleHomeBoredom;el.appendChild(boredom);
    }
  }
}
function recordMood(mood){
  if(!mood||!D.moods.some(item=>item.id===mood.id))return;
  clearMoodEntryDraft();pendingMoodId=mood.id;
  renderMoodButtons();renderMoodIntensityPicker();renderMoodActivityPicker();
  requestAnimationFrame(()=>document.querySelector('.screen.active .mood-intensity-scale button')?.focus({preventScroll:true}));
}
function renderMoodIntensityPicker(){
  const mood=pendingMoodId&&D.moods.find(item=>item.id===pendingMoodId);
  const targets=['moodIntensityPicker','mealMoodIntensityPicker'].map(id=>document.getElementById(id)).filter(Boolean);
  if(!mood)pendingMoodId=null;
  for(const el of targets){
    if(!pendingMoodId){el.hidden=true;el.innerHTML='';el.onkeydown=null;continue;}
    el.hidden=false;el.innerHTML='';el.onkeydown=event=>{if(event.key==='Escape'){event.preventDefault();cancelMoodIntensity();}};
    const head=document.createElement('div');head.className='mood-intensity-head';
    const title=document.createElement('span');title.className='mood-intensity-title';title.textContent=`${mood.emoji||'🙂'} 「${mood.label||'気分'}」は今どのくらい当てはまる？`;
    const cancel=document.createElement('button');cancel.type='button';cancel.className='mood-intensity-cancel';cancel.textContent='やめる';cancel.onclick=cancelMoodIntensity;
    head.append(title,cancel);el.appendChild(head);
    const anchor=document.createElement('div');anchor.className='mood-intensity-anchor';anchor.textContent='目安：0＝ない・5＝中くらい・10＝とても強い';el.appendChild(anchor);
    const scale=document.createElement('div');scale.className='mood-intensity-scale';scale.setAttribute('role','group');scale.setAttribute('aria-label',`「${mood.label||'気分'}」が今どのくらい当てはまるか、0から10`);
    for(let value=0;value<=10;value++){
      const btn=document.createElement('button');btn.type='button';btn.textContent=value;btn.setAttribute('aria-label',`「${mood.label||'気分'}」の度合い ${value}/10`);btn.onclick=()=>commitMoodIntensity(mood.id,value);scale.appendChild(btn);
    }
    el.appendChild(scale);
  }
}
function cancelMoodIntensity(){
  const moodId=pendingMoodId;clearMoodEntryDraft();renderMoodButtons();renderMoodIntensityPicker();renderMoodActivityPicker();focusMoodButton(moodId);
}
function commitMoodIntensity(moodId,value){
  const intensity=moodIntensity(value),mood=pendingMoodId===moodId&&D.moods.find(item=>item.id===moodId);
  if(intensity===null||!mood)return;
  const stamp=Date.now(),log=normalizeMoodLog({id:uid(),moodId:mood.id,emoji:mood.emoji||'🙂',label:mood.label||'気分',intensity,createdAt:stamp,updatedAt:stamp});
  D.moodLogs.unshift(log);if(D.moodLogs.length>2000)D.moodLogs.length=2000;
  pendingMoodId=null;pendingMoodActivityLogId=log.id;moodActivityUnlockAt=Date.now()+450;
  save();renderMoodButtons();renderMoodIntensityPicker();renderMoodActivityPicker();renderActivityTimeline();sfxDone();
  focusMoodActivityTitle();
  toast(`${mood.emoji||'🙂'} ${mood.label||'気分'} ${intensity}/10を${activityTimeLabel(stamp).replace('今日 ','')}に記録`);
}
function renderMoodActivityPicker(){
  const log=pendingMoodActivityLogId&&liveLogs(D.moodLogs).find(item=>item.id===pendingMoodActivityLogId);
  const targets=['moodActivityPicker','mealMoodActivityPicker'].map(id=>document.getElementById(id)).filter(Boolean);
  if(!log||moodActivityOption(log.previousActivity)){pendingMoodActivityLogId=null;moodActivityUnlockAt=0;}
  const locked=!!pendingMoodActivityLogId&&Date.now()<moodActivityUnlockAt;
  if(locked){
    const logId=pendingMoodActivityLogId,wait=moodActivityUnlockAt-Date.now()+10;
    setTimeout(()=>{
      if(pendingMoodActivityLogId!==logId)return;
      moodActivityUnlockAt=0;
      for(const id of ['moodActivityPicker','mealMoodActivityPicker']){
        const picker=document.getElementById(id);if(!picker)continue;
        const title=picker.querySelector('.mood-activity-title');if(title)title.textContent='直前は何をしてた？';
        picker.querySelectorAll('button').forEach(btn=>btn.disabled=false);
      }
    },wait);
  }
  for(const el of targets){
    if(!pendingMoodActivityLogId){el.hidden=true;el.innerHTML='';continue;}
    const logId=log.id;
    el.hidden=false;el.innerHTML='';
    const head=document.createElement('div');head.className='mood-activity-head';
    const title=document.createElement('span');title.className='mood-activity-title';title.tabIndex=-1;title.textContent=locked?'✓ 記録しました。直前は何をしてた？':'直前は何をしてた？';
    const skip=document.createElement('button');skip.type='button';skip.className='mood-activity-skip';skip.textContent='スキップ';
    skip.disabled=locked;skip.onclick=()=>skipMoodPreviousActivity(logId);
    head.append(title,skip);el.appendChild(head);
    const options=document.createElement('div');options.className='mood-activity-options';
    for(const option of MOOD_ACTIVITY_OPTIONS){
      const btn=document.createElement('button');btn.type='button';btn.className='mood-activity-chip';
      btn.textContent=`${option.emoji} ${option.label}`;btn.disabled=locked;btn.onclick=()=>setMoodPreviousActivity(logId,option.id);
      options.appendChild(btn);
    }
    el.appendChild(options);
  }
}
function setMoodPreviousActivity(logId,activityId){
  if(pendingMoodActivityLogId!==logId||Date.now()<moodActivityUnlockAt)return;
  const option=moodActivityOption(activityId),log=liveLogs(D.moodLogs).find(item=>item.id===logId);
  if(!option||!log)return;
  const moodId=log.moodId;
  log.previousActivity=option.id;log.updatedAt=Date.now();pendingMoodActivityLogId=null;moodActivityUnlockAt=0;
  save();renderMoodActivityPicker();renderActivityTimeline();
  focusMoodButton(moodId);
  toast(`${option.emoji} ${option.label}を直前の行動に記録`);
}
function skipMoodPreviousActivity(logId){
  if(pendingMoodActivityLogId!==logId||Date.now()<moodActivityUnlockAt)return;
  const log=liveLogs(D.moodLogs).find(item=>item.id===logId),moodId=log&&log.moodId;
  pendingMoodActivityLogId=null;moodActivityUnlockAt=0;renderMoodActivityPicker();focusMoodButton(moodId);
}
function noteContextLabel(note){
  if(!note||!note.stepName)return '';
  return `${note.routineName||'ルーチン'} › ${note.stepName}`;
}
function activityLogStamp(log){
  if(Number(log&&log.completedAt)>0)return Number(log.completedAt);
  if(!log||!log.date)return 0;
  const parsed=new Date(`${log.date}T${log.time||'00:00'}:00`).getTime();
  return Number.isFinite(parsed)?parsed:0;
}
function activityTimeLabel(stamp){
  const d=new Date(stamp),now=new Date();
  const time=`${String(d.getHours()).padStart(2,'0')}:${String(d.getMinutes()).padStart(2,'0')}`;
  if(localDateKey(d)===localDateKey(now))return `今日 ${time}`;
  const yesterday=new Date(now);yesterday.setDate(now.getDate()-1);
  if(localDateKey(d)===localDateKey(yesterday))return `昨日 ${time}`;
  return `${d.getMonth()+1}/${d.getDate()} ${time}`;
}
function routineRunDisplay(log){
  if(log.endType==='saved')return{icon:'💾',label:'途中保存',tone:'routine-saved'};
  if(log.status==='interrupted'||log.endType==='interrupted')return{icon:'⏹️',label:'中断',tone:'routine-interrupted'};
  if(log.endType==='auto')return{icon:'⏰',label:'自動終了',tone:'routine-auto'};
  if(log.endType==='manual')return{icon:'🏁',label:'手動終了',tone:'routine-manual'};
  return{icon:'✅',label:'完了（旧記録）',tone:'routine-legacy'};
}
function routineRunTag(log,display=routineRunDisplay(log)){
  const parts=[display.label];
  if(log.microEntry)parts.push('10秒入口');
  parts.push(quickTimerDurationLabel(log.durationSec));
  if(log.total>0)parts.push(`${log.done}/${log.total}`);
  return parts.join('・');
}
function collectActivityTimelineItems(cutoff,now){
  const items=[];
  for(const note of liveLogs(D.personalNotes)){
    const stamp=Number(note.createdAt)||0;
    const context=noteContextLabel(note);
    if(stamp>=cutoff&&stamp<=now)items.push({id:`note-${note.id}`,kind:'note',icon:'📝',label:context?`実行メモ・${context}`:'ひとことメモ',text:note.text||'',stamp});
  }
  for(const log of liveLogs(D.moodLogs)){
    const stamp=Number(log.createdAt)||0;
    const intensity=moodIntensity(log.intensity),tags=[intensity===null?'':`強さ ${intensity}/10`,moodActivityLabel(log.previousActivity)].filter(Boolean);
    if(stamp>=cutoff&&stamp<=now)items.push({id:`mood-${log.id}`,kind:'mood',icon:log.emoji||'🌡️',label:'今の気分',text:log.label||'気分',tag:tags.join('・'),stamp});
  }
  for(const log of liveLogs(D.habitLogs)){
    const stamp=activityLogStamp(log);
    if(stamp>=cutoff&&stamp<=now)items.push({id:`habit-${log.id}`,kind:'check',icon:'✅',label:'チェックリスト・毎日',text:log.habitName||'削除済みの項目',tag:[log.slot?`予定 ${log.slot}`:'',log.memo?'📝 メモあり':''].filter(Boolean).join('・'),stamp});
  }
  for(const log of liveLogs(D.todayTaskLogs)){
    const stamp=activityLogStamp(log);
    if(stamp>=cutoff&&stamp<=now)items.push({id:`task-${log.id}`,kind:'check',icon:'✅',label:'チェックリスト・今日だけ',text:log.taskName||'削除済みの項目',tag:log.memo?'📝 メモあり':'',stamp});
  }
  for(const log of liveLogs(D.routineRunLogs)){
    const stamp=Number(log.endedAt)||0,display=routineRunDisplay(log);
    if(stamp>=cutoff&&stamp<=now)items.push({id:`routine-${log.id}`,kind:'routine',tone:display.tone,icon:display.icon,label:`ルーチン・${display.label}`,text:log.routineName||'ルーチン',tag:routineRunTag(log,display),stamp});
  }
  for(const log of liveLogs(D.stopwatchLogs)){
    const stamp=Number(log.endedAt)||0;
    const page=activityPageById(log.pageId);
    if(stamp>=cutoff&&stamp<=now)items.push({id:`stopwatch-${log.id}`,kind:'stopwatch',icon:log.emoji||'⏱️',label:log.source==='lifelog'?'ライフログ':'1ボタン計測',text:log.source==='lifelog'?log.label:(page?page.title:log.label||'作業'),logId:log.source==='lifelog'?log.id:'',pageId:page?page.id:log.pageId||'',tag:quickTimerDurationLabel(log.durationSec),stamp});
  }
  for(const item of mealTimelineItems(cutoff,now))items.push(Object.assign({id:`meal-${stableHash(`${item.kind}|${item.stamp}|${item.text}`)}`},item));
  return items.sort((a,b)=>b.stamp-a.stamp);
}
function renderActivityTimeline(){
  const el=document.getElementById('activityTimeline');
  if(!el)return;
  const now=Date.now(),items=collectActivityTimelineItems(1,now).slice(0,30);
  el.innerHTML='';
  if(!items.length){el.innerHTML='<p class="muted">メモ、気分、チェック完了、ルーチン、計測記録はまだありません。</p>';return;}
  for(const item of items){
    const row=document.createElement('article');row.className=`activity-item ${item.kind}${item.tone?` ${item.tone}`:''}`;
    row.innerHTML=`<div class="activity-current"><span class="activity-icon">${esc(item.icon)}</span><div class="activity-line"><span class="activity-summary"><span class="activity-text">${esc(item.text)}</span>${item.tag?`<span class="activity-mood-tag">${esc(item.tag)}</span>`:''}</span><time class="activity-time">${activityTimeLabel(item.stamp)}</time></div></div>`;
    if(item.kind==='stopwatch'){
      row.classList.add('activity-page-link');row.tabIndex=0;row.setAttribute('role','button');row.setAttribute('aria-label',item.logId?`${item.text}のライフログを編集`:`${item.text}の活動ページを開く`);
      row.onclick=()=>{if(item.logId){if(showScreen('scr-lifelog')){lifeLogHistoryLimit=Math.max(lifeLogHistoryLimit,D.stopwatchLogs.length);editLifeLog(item.logId);document.querySelector('.life-log-editor')?.scrollIntoView({block:'center'});}}else openActivityPage(item.text,item.pageId||'',false);};
      row.onkeydown=event=>{if(event.key==='Enter'||event.key===' '){event.preventDefault();row.click();}};
    }
    el.appendChild(row);
  }
}
function updateMemoCount(){
  const input=document.getElementById('personalMemoInput');
  const count=document.getElementById('memoCharCount');
  if(input&&count)count.textContent=input.value.length;
}
function submitShortcut(event,submit){
  if(event.key!=='Enter'||(!event.metaKey&&!event.ctrlKey)||event.isComposing||event.keyCode===229)return;
  event.preventDefault();submit();
}
let memoReturnFocus=null;
function openMemoComposer(){
  const modal=document.getElementById('memoModal');
  if(!modal.hidden)return;
  memoReturnFocus=document.activeElement;
  modal.hidden=false;document.body.classList.add('memo-open');
  document.getElementById('memoFab').setAttribute('aria-expanded','true');
  renderPersonalNotes();renderMoodButtons();renderMoodIntensityPicker();renderMoodActivityPicker();updateMemoCount();
  document.getElementById('personalMemoInput').focus({preventScroll:true});
}
function closeMemoComposer(restoreFocus=true){
  const modal=document.getElementById('memoModal');
  if(modal.hidden)return;
  memoVoiceSubmitOnEnd=false;memoVoiceKeepAlive=false;
  if(memoRecognition){
    memoRecognition.onstart=null;memoRecognition.onresult=null;memoRecognition.onend=null;memoRecognition.onerror=null;
    try{memoRecognition.abort();}catch(e){}
    memoRecognition=null;
  }
  finishMemoVoiceUI();
  modal.hidden=true;document.body.classList.remove('memo-open');
  document.getElementById('memoFab').setAttribute('aria-expanded','false');
  if(restoreFocus&&memoReturnFocus?.isConnected)memoReturnFocus.focus({preventScroll:true});
  memoReturnFocus=null;
}
document.getElementById('memoModal').addEventListener('keydown',event=>{
  if(event.key==='Escape'){event.preventDefault();closeMemoComposer();return;}
  if(event.key!=='Tab')return;
  const controls=[...event.currentTarget.querySelectorAll('button,input,textarea,select,a[href],[tabindex="0"]')].filter(el=>!el.disabled&&el.getClientRects().length);
  const first=controls[0],last=controls[controls.length-1];
  if(event.shiftKey&&document.activeElement===first){event.preventDefault();last.focus();}
  else if(!event.shiftKey&&document.activeElement===last){event.preventDefault();first.focus();}
});
function addPersonalNote(){
  const input=document.getElementById('personalMemoInput');
  const text=input.value.trim();
  if(!text){toast('📝 メモを入力してください');return;}
  D.personalNotes.push({id:uid(),text,createdAt:Date.now()});
  memoVoiceKeepAlive=false;
  if(memoRecognition)try{memoRecognition.stop();}catch(e){}
  input.value='';input.blur();updateMemoCount();save();renderPersonalNotes();renderActivityTimeline();
  if(document.getElementById('scr-set').classList.contains('active'))renderAllNotes();
  closeMemoComposer();
  toast('📮 メモしました');sfxDone();
}
function addRunNote(){
  if(!run)return;
  const input=document.getElementById('runNoteInput'),text=input.value.trim();
  if(!text){toast('📝 メモを入力してください');return;}
  const step=run.r.steps[run.idx];
  D.personalNotes.push({id:uid(),text,createdAt:Date.now(),source:'run',routineId:run.r.id,routineName:run.r.name,stepId:step.id,stepName:step.name});
  input.value='';input.blur();save();renderPersonalNotes();renderActivityTimeline();
  toast(`📝 「${step.name}」のメモを記録しました`);sfxDone();
}
let memoRecognition=null,memoListening=false,memoVoiceIdleTm=null,memoVoiceKeepAlive=false,memoVoiceIdleUntil=0,memoVoiceSubmitOnEnd=false;
function finishMemoVoiceUI(){
  clearTimeout(memoVoiceIdleTm);memoListening=false;memoVoiceKeepAlive=false;
  const btn=document.getElementById('memoMicBtn'),status=document.getElementById('memoVoiceStatus');
  btn.classList.remove('listening');btn.textContent='🎙️ 音声';status.textContent='マイクで音声入力できます';
}
function scheduleMemoVoiceStop(){
  clearTimeout(memoVoiceIdleTm);
  memoVoiceIdleTm=setTimeout(()=>{memoVoiceSubmitOnEnd=false;memoVoiceKeepAlive=false;try{memoRecognition.stop();}catch(e){finishMemoVoiceUI();}},Math.max(0,memoVoiceIdleUntil-Date.now()));
}
function toggleMemoVoice(){
  const SpeechRecognition=window.SpeechRecognition||window.webkitSpeechRecognition;
  if(!SpeechRecognition){toast('⚠️ このブラウザは音声入力に対応していません');return;}
  const input=document.getElementById('personalMemoInput');
  if(memoListening){
    memoVoiceSubmitOnEnd=true;memoVoiceKeepAlive=false;
    try{memoRecognition.stop();}catch(e){memoVoiceSubmitOnEnd=false;finishMemoVoiceUI();memoRecognition=null;if(input.value.trim())addPersonalNote();}
    return;
  }
  const btn=document.getElementById('memoMicBtn');
  const status=document.getElementById('memoVoiceStatus');
  memoVoiceSubmitOnEnd=false;
  memoRecognition=new SpeechRecognition();
  memoRecognition.lang='ja-JP';memoRecognition.interimResults=true;memoRecognition.continuous=true;
  let before=input.value.trim();
  memoRecognition.onstart=()=>{
    if(!memoListening){memoListening=true;memoVoiceKeepAlive=true;memoVoiceIdleUntil=Date.now()+8000;btn.classList.add('listening');btn.textContent='⏹ 停止';status.textContent='聞いています…（無音5秒で終了）';}
    scheduleMemoVoiceStop();
  };
  memoRecognition.onresult=e=>{
    let heard='';
    for(let i=0;i<e.results.length;i++)heard+=e.results[i][0].transcript;
    input.value=(before+(before&&heard?' ':'')+heard).slice(0,280);
    updateMemoCount();
    memoVoiceIdleUntil=Date.now()+5500;scheduleMemoVoiceStop();
  };
  memoRecognition.onerror=e=>{
    if(e.error==='not-allowed'){memoVoiceSubmitOnEnd=false;memoVoiceKeepAlive=false;toast('⚠️ マイクの使用を許可してください');}
    else if(e.error!=='aborted'&&e.error!=='no-speech')toast('⚠️ 音声を認識できませんでした');
  };
  memoRecognition.onend=()=>{
    clearTimeout(memoVoiceIdleTm);
    if(memoVoiceSubmitOnEnd){
      memoVoiceSubmitOnEnd=false;finishMemoVoiceUI();memoRecognition=null;
      if(input.value.trim())addPersonalNote();
      return;
    }
    if(memoVoiceKeepAlive&&Date.now()<memoVoiceIdleUntil){before=input.value.trim();setTimeout(()=>{if(!memoVoiceKeepAlive){finishMemoVoiceUI();return;}try{memoRecognition.start();}catch(e){finishMemoVoiceUI();}},200);return;}
    finishMemoVoiceUI();
  };
  try{memoRecognition.start();}catch(e){toast('⚠️ 音声入力を開始できませんでした');}
}
