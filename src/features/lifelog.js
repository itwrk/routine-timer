function activityPageById(id){return id?liveLogs(D.activityPages).find(page=>page.id===id)||null:null;}
function activityPageForLabel(label){
  const key=String(label||'').trim().toLocaleLowerCase('ja-JP');if(!key)return null;
  return [...liveLogs(D.activityPages)].sort((a,b)=>(b.updatedAt||0)-(a.updatedAt||0)).find(page=>page.title.toLocaleLowerCase('ja-JP')===key||(page.aliases||[]).some(alias=>alias.toLocaleLowerCase('ja-JP')===key))||null;
}
function buildQuickTimerChoiceItems(pageFirst=false){
  const choices=[],seenPages=new Set(),seenLabels=new Set();
  const add=(rawLabel,rawPageId='')=>{
    let page=activityPageById(rawPageId)||activityPageForLabel(rawLabel),label=String(page?page.title:rawLabel||'').trim().slice(0,80),pageId=page?page.id:String(rawPageId||'');
    const labelKey=label.toLocaleLowerCase('ja-JP');if(!label||seenLabels.has(labelKey)||(pageId&&seenPages.has(pageId)))return;
    seenLabels.add(labelKey);if(pageId)seenPages.add(pageId);choices.push({label,pageId});
  };
  if(D.activeStopwatch)add(D.activeStopwatch.label,D.activeStopwatch.pageId);
  const addPages=()=>{for(const page of [...liveLogs(D.activityPages)].sort((a,b)=>(b.updatedAt||0)-(a.updatedAt||0)))add(page.title,page.id);};
  const addLogs=()=>{for(const log of [...liveLogs(D.stopwatchLogs)].sort((a,b)=>(b.endedAt||0)-(a.endedAt||0)))add(log.label,log.pageId);};
  if(pageFirst){addPages();addLogs();}else{addLogs();addPages();}
  return choices.slice(0,100);
}
function quickTimerChoiceItems(){return buildQuickTimerChoiceItems(false);}
function quickTimerPageItems(){return buildQuickTimerChoiceItems(true);}
function quickTimerClock(ms){
  const total=Math.max(0,Math.floor(ms/1000)),hours=Math.floor(total/3600),minutes=Math.floor(total%3600/60),seconds=total%60;
  return hours?`${hours}:${String(minutes).padStart(2,'0')}:${String(seconds).padStart(2,'0')}`:`${String(minutes).padStart(2,'0')}:${String(seconds).padStart(2,'0')}`;
}
function quickTimerDurationLabel(sec){
  const total=Math.max(0,Number(sec)||0),hours=Math.floor(total/3600),minutes=Math.floor(total%3600/60),seconds=total%60;
  if(hours)return `${hours}時間${minutes?minutes+'分':''}${seconds?seconds+'秒':''}`;
  if(minutes)return `${minutes}分${seconds?seconds+'秒':''}`;
  return `${seconds}秒`;
}
function updateQuickTimerClock(){
  if(!D.activeStopwatch)return;
  const value=quickTimerClock(Date.now()-D.activeStopwatch.startedAt);
  for(const id of ['quickTimerClock','activityPageClock']){const el=document.getElementById(id);if(el)el.textContent=value;}
}
function startQuickTimerTicker(){
  if(quickTimerInterval!==null)return;
  quickTimerInterval=setInterval(updateQuickTimerClock,1000);
}
function stopQuickTimerTicker(){if(quickTimerInterval!==null)clearInterval(quickTimerInterval);quickTimerInterval=null;}
function resumeQuickTimer(){
  const before=JSON.stringify(D.activeStopwatch);restoreLocalStopwatch();
  if(before!==JSON.stringify(D.activeStopwatch)){
    renderQuickTimer();
    if(document.getElementById('scr-activity-page')?.classList.contains('active')&&!activityPageEditing)renderActivityPage();
  }
  renderLifeLogIndicator();
  if(D.activeStopwatch){updateQuickTimerClock();startQuickTimerTicker();}else stopQuickTimerTicker();
}
document.addEventListener('visibilitychange',()=>{if(!document.hidden)resumeQuickTimer();});
window.addEventListener('focus',resumeQuickTimer);
window.addEventListener('pageshow',resumeQuickTimer);
window.addEventListener('storage',event=>{if(event.key===ACTIVE_STOPWATCH_KEY)resumeQuickTimer();});
function currentQuickTimerActivityPage(){
  const active=D.activeStopwatch;if(!active)return null;
  return activityPageById(active.pageId)||activityPageForLabel(active.label);
}
function quickTimerPagePreviewHtml(){
  const page=currentQuickTimerActivityPage();if(!page)return '';
  const body=page.body||'このページはまだ空です。';
  return `<button class="quick-timer-page-preview show" id="quickTimerPagePreview" type="button" data-action-click="openCurrentActivityPage-204ccab5"><span class="quick-timer-page-preview-head"><b>${esc(page.emoji)}</b><b>${esc(page.title)}</b><span>ページを開く →</span></span><span class="quick-timer-page-preview-body">${esc(body)}</span></button>`;
}
function updateQuickTimerPagePreview(){
  const current=document.getElementById('quickTimerPagePreview'),html=quickTimerPagePreviewHtml();
  if(current){if(html)current.outerHTML=html;else current.remove();return;}
  if(!html)return;
  const actions=document.querySelector('#quickTimerCard .quick-timer-actions');if(actions)actions.insertAdjacentHTML('beforebegin',html);
}
let lifeLogDraft={label:'',stepId:'',emoji:''},lifeLogEditingId=null,lifeLogEditDraft=null,lifeLogHistoryLimit=50;
function lifeLogStepItems(){
  const items=[],seen=new Set();
  for(const routine of D.routines)for(const step of routine.steps||[]){
    if(!String(step.name||'').trim())continue;
    const id=step.sharedId?`shared:${step.sharedId}`:`step:${routine.id}:${step.id}`;
    if(seen.has(id))continue;seen.add(id);
    items.push({id,label:String(step.name).trim().slice(0,80),emoji:step.emoji||'✅',from:routine.name||'ルーチン',preset:false});
  }
  PRESET_STEPS.forEach((step,i)=>items.push({id:`preset:${i}`,label:step.name,emoji:step.emoji,from:'プリセット',preset:true}));
  return items;
}
function lifeLogStepOptions(selected=''){
  const items=lifeLogStepItems();
  return '<option value="">選択しない（自由入力・無題）</option>'+[false,true].map(preset=>`<optgroup label="${preset?'プリセット（日常ステップ）':'ルーチンのステップ'}">${items.filter(item=>item.preset===preset).map(item=>`<option value="${esc(item.id)}"${item.id===selected?' selected':''}>${esc(`${item.emoji} ${item.label}${preset?'':`（${item.from}）`}`)}</option>`).join('')}</optgroup>`).join('');
}
function renderLifeLogIndicator(){
  const active=!!D.activeStopwatch,nav=document.querySelector('.tabbar button[data-scr="scr-lifelog"]');
  if(nav){nav.classList.toggle('lifelog-running',active);nav.setAttribute('aria-label',active?'ライフログ（計測中）':'ライフログ');nav.querySelector('.ti').textContent=active?'🔴':'⏱️';}
  const shortcut=document.getElementById('homeLifeLogButton');if(shortcut)shortcut.textContent=active?'🔴 ライフログ':'⏱️ ライフログ';
}
function renderLifeLog(){renderQuickTimer();renderLifeLogHistory();}
function renderQuickTimer(){
  renderLifeLogIndicator();
  const card=document.getElementById('quickTimerCard');if(!card)return;
  const active=D.activeStopwatch,draft=active||lifeLogDraft;
  card.classList.toggle('running',!!active);
  card.innerHTML=`<div class="quick-timer-head"><h2>${active?'🔴 ライフログ計測中':'⏱️ ライフログ'}</h2><span class="quick-timer-clock" id="quickTimerClock" role="timer" aria-label="経過時間">${active?quickTimerClock(Date.now()-active.startedAt):'00:00'}</span></div>
    <p class="muted">${active?'日付をまたいでも、画面を閉じても、この端末で終了するまで計測します。':'開始を押すとすぐ計測。内容は後から決めてもOK。'}</p>
    ${active?`<p class="life-log-time">開始 ${esc(timelineDateTime(active.startedAt))}</p>`:''}
    <div class="life-log-fields"><label>ステップライブラリから選ぶ<select id="lifeLogStep" data-action-change="chooseLifeLogStep-3b0cf722">${lifeLogStepOptions(draft.stepId)}</select></label>
    <label>内容（空欄なら「無題」）<input id="quickTimerLabel" type="text" maxlength="80" value="${esc(draft.label||'')}" placeholder="何の時間？ 後から入力もできます" data-action-input="updateLifeLogLabel-57fb6cbe"></label></div>
    <button class="btn ${active?'btn-p':'btn-c'} btn-full quick-timer-btn" id="${active?'lifeLogEnd':'lifeLogStart'}" type="button" data-action-click="if-644ef833" data-action-click-args="${actionArgs(active)}">${active?'■ 終了して記録':'▶ 開始'}</button>`;
  if(active)startQuickTimerTicker();else stopQuickTimerTicker();
}
function updateLifeLogLabel(value){
  const draft=D.activeStopwatch||lifeLogDraft;draft.label=String(value||'').slice(0,80);draft.stepId='';draft.emoji='';
  const select=document.getElementById('lifeLogStep');if(select)select.value='';
  if(D.activeStopwatch){draft.pageId=(activityPageForLabel(draft.label)||{}).id||'';draft.updatedAt=Date.now();persistActiveStopwatch();localStorage.setItem(KEY,JSON.stringify(D));}
}
function chooseLifeLogStep(id){
  const draft=D.activeStopwatch||lifeLogDraft,item=lifeLogStepItems().find(item=>item.id===id);
  Object.assign(draft,item?{label:item.label,stepId:item.id,emoji:item.emoji}:{label:'',stepId:'',emoji:''});
  if(D.activeStopwatch){draft.pageId=(activityPageForLabel(draft.label)||{}).id||'';draft.updatedAt=Date.now();persistActiveStopwatch();localStorage.setItem(KEY,JSON.stringify(D));}
  renderQuickTimer();
}
function startLifeLog(){
  restoreLocalStopwatch();if(D.activeStopwatch){renderQuickTimer();return;}
  const now=Date.now();D.activeStopwatch=Object.assign({id:uid(),pageId:'',source:'lifelog',startedAt:now,updatedAt:now},lifeLogDraft);
  D.activeStopwatch.pageId=(activityPageForLabel(D.activeStopwatch.label)||{}).id||'';
  persistActiveStopwatch();save();renderQuickTimer();toast('▶ ライフログの計測を始めました');
}
function finishLifeLog(){
  restoreLocalStopwatch();if(!D.activeStopwatch){renderQuickTimer();return;}
  clearTimeout(quickTimerSaveTm);
  const active=D.activeStopwatch,now=Math.max(active.startedAt,Date.now()),label=String(active.label||'').trim().slice(0,80)||'無題';
  const log=normalizeStopwatchLog(Object.assign({},active,{label,endedAt:now,durationSec:Math.max(0,Math.round((now-active.startedAt)/1000)),updatedAt:now}));
  D.stopwatchLogs.unshift(log);D.activeStopwatch=null;lifeLogDraft={label:'',stepId:'',emoji:''};
  save();persistActiveStopwatch();renderLifeLog();renderActivityTimeline();sfxDone();toast(`⏹ ${label}：${quickTimerDurationLabel(log.durationSec)}を記録しました`);
  logRecordToCalendar(log,'lifelog');
}
function renderLifeLogHistory(){
  const el=document.getElementById('lifeLogHistory');if(!el)return;
  const logs=[...liveLogs(D.stopwatchLogs)].sort((a,b)=>(b.startedAt||0)-(a.startedAt||0));
  document.getElementById('lifeLogCount').textContent=`${logs.length}件`;el.innerHTML='';
  if(!logs.length){el.innerHTML='<p class="muted" style="margin-top:12px">記録はまだありません。「開始」から時間を残せます。</p>';return;}
  for(const log of logs.slice(0,lifeLogHistoryLimit)){
    const row=document.createElement('article');row.className='life-log-entry';
    row.innerHTML=`<div class="life-log-row"><strong class="life-log-name">${esc(`${log.emoji||'⏱️'} ${log.label||'無題'}`)}</strong><span class="life-log-duration">${quickTimerDurationLabel(log.durationSec)}</span><button class="btn btn-g btn-sm life-log-edit" type="button">編集</button></div><span class="life-log-time">${esc(timelineDateTime(log.startedAt))} → ${esc(timelineDateTime(log.endedAt))}</span>`;
    row.querySelector('.life-log-edit').onclick=()=>editLifeLog(log.id);
    if(lifeLogEditingId===log.id&&lifeLogEditDraft){
      const editor=document.createElement('div');editor.className='life-log-editor';
      editor.innerHTML=`<div class="life-log-fields"><label>ステップライブラリから選ぶ<select class="life-log-edit-step">${lifeLogStepOptions(lifeLogEditDraft.stepId)}</select></label><label>内容（空欄なら「無題」）<input class="life-log-edit-label" type="text" maxlength="80" value="${esc(lifeLogEditDraft.label)}" placeholder="何の時間でしたか？"></label></div><div class="life-log-edit-actions"><button class="btn btn-c btn-sm life-log-save" type="button">保存</button><button class="btn btn-g btn-sm life-log-cancel" type="button">キャンセル</button></div>`;
      const input=editor.querySelector('.life-log-edit-label'),select=editor.querySelector('.life-log-edit-step');
      input.oninput=()=>{Object.assign(lifeLogEditDraft,{label:input.value,stepId:'',emoji:''});select.value='';};
      select.onchange=()=>{const item=lifeLogStepItems().find(item=>item.id===select.value);Object.assign(lifeLogEditDraft,item?{label:item.label,stepId:item.id,emoji:item.emoji}:{label:'',stepId:'',emoji:''});input.value=lifeLogEditDraft.label;};
      editor.querySelector('.life-log-save').onclick=saveLifeLogEdit;
      editor.querySelector('.life-log-cancel').onclick=()=>{lifeLogEditingId=null;lifeLogEditDraft=null;renderLifeLogHistory();};
      row.appendChild(editor);
    }
    el.appendChild(row);
  }
  if(logs.length>lifeLogHistoryLimit){const more=document.createElement('button');more.className='btn btn-g btn-sm btn-full';more.type='button';more.textContent='以前の記録を表示';more.onclick=()=>{lifeLogHistoryLimit+=50;renderLifeLogHistory();};el.appendChild(more);}
}
function editLifeLog(id){
  const log=liveLogs(D.stopwatchLogs).find(log=>log.id===id);if(!log)return;
  lifeLogEditingId=id;lifeLogEditDraft={label:log.label==='無題'?'':log.label,stepId:log.stepId||'',emoji:log.emoji||''};
  renderLifeLogHistory();requestAnimationFrame(()=>document.querySelector('.life-log-edit-label')?.focus({preventScroll:true}));
}
function saveLifeLogEdit(){
  const log=liveLogs(D.stopwatchLogs).find(log=>log.id===lifeLogEditingId);if(!log||!lifeLogEditDraft)return;
  Object.assign(log,lifeLogEditDraft,{label:String(lifeLogEditDraft.label||'').trim().slice(0,80)||'無題',updatedAt:Date.now()});
  log.pageId=(activityPageForLabel(log.label)||{}).id||'';
  save();lifeLogEditingId=null;lifeLogEditDraft=null;renderLifeLogHistory();renderActivityTimeline();toast('💾 ライフログを保存しました');
}
function updateQuickTimerLabel(value){
  if(!D.activeStopwatch)return;D.activeStopwatch.label=String(value||'').slice(0,80);D.activeStopwatch.pageId=(activityPageForLabel(D.activeStopwatch.label)||{}).id||'';D.activeStopwatch.updatedAt=Date.now();
  document.querySelectorAll('.quick-timer-preset').forEach(btn=>btn.classList.toggle('active',btn.dataset.label===D.activeStopwatch.label));
  updateQuickTimerPagePreview();
  persistActiveStopwatch();
  clearTimeout(quickTimerSaveTm);quickTimerSaveTm=setTimeout(()=>localStorage.setItem(KEY,JSON.stringify(D)),350);
}
function chooseQuickTimerLabel(value,pageId=''){
  if(!value||!D.activeStopwatch)return;
  const input=document.getElementById('quickTimerLabel');if(input)input.value=value;
  updateQuickTimerLabel(value);D.activeStopwatch.pageId=String(pageId||D.activeStopwatch.pageId||'');persistActiveStopwatch();if(input)input.focus();
}
function chooseQuickTimerSelect(select){const option=select&&select.options[select.selectedIndex];if(option&&option.value)chooseQuickTimerLabel(option.value,option.dataset.pageId||'');}
function toggleQuickTimer(){if(D.activeStopwatch)finishLifeLog();else startLifeLog();}
function ensureActivityPage(label,pageId=''){
  const title=String(label||'作業').trim().slice(0,80)||'作業',stableId=`activity-${stableHash(title.normalize('NFKC').toLocaleLowerCase('ja-JP'))}`;
  let page=activityPageById(pageId)||activityPageForLabel(title)||activityPageById(stableId),created=false;
  if(!page){page=normalizeActivityPage({id:stableId,title,createdAt:Date.now(),updatedAt:Date.now()});D.activityPages.push(page);created=true;}
  return{page,created};
}
function openActivityPage(label,pageId='',linkActive=true){
  const found=ensureActivityPage(label,pageId),page=found.page;let activeChanged=false;
  if(linkActive&&D.activeStopwatch){D.activeStopwatch.label=page.title;D.activeStopwatch.pageId=page.id;D.activeStopwatch.updatedAt=Date.now();activeChanged=true;}
  selectedActivityPageId=page.id;activityPageEditing=found.created;
  if(activeChanged)persistActiveStopwatch();
  if(found.created)save();else if(activeChanged)localStorage.setItem(KEY,JSON.stringify(D));
  renderQuickTimer();showScreen('scr-activity-page');window.scrollTo({top:0,behavior:'smooth'});
}
function openCurrentActivityPage(){
  if(!D.activeStopwatch)return;
  const input=document.getElementById('quickTimerLabel'),label=String(input?input.value:D.activeStopwatch.label||'').trim().slice(0,80)||'作業';
  openActivityPage(label,D.activeStopwatch.pageId,true);
}
function closeActivityPage(){if(showScreen('scr-home'))window.scrollTo({top:0,behavior:'smooth'});}
function activityPageLogs(page){
  const names=new Set([page.title,...(page.aliases||[])].map(x=>String(x).toLocaleLowerCase('ja-JP')));
  return liveLogs(D.stopwatchLogs).filter(log=>log.pageId===page.id||(!log.pageId&&names.has(String(log.label||'').toLocaleLowerCase('ja-JP')))).sort((a,b)=>(b.endedAt||0)-(a.endedAt||0));
}
function activityPageUpdatedLabel(stamp){
  if(!stamp)return '';
  const d=new Date(stamp);return `${d.getFullYear()}/${d.getMonth()+1}/${d.getDate()} ${String(d.getHours()).padStart(2,'0')}:${String(d.getMinutes()).padStart(2,'0')}`;
}
function activityPageBodyHtml(text){return esc(text).replace(/(https?:\/\/[^\s<]+)/g,'<a href="$1" target="_blank" rel="noopener noreferrer">$1</a>');}
function renderActivityPage(){
  const card=document.getElementById('activityPageCard'),page=activityPageById(selectedActivityPageId);if(!card)return;
  if(!page){showScreen('scr-home');return;}
  const active=D.activeStopwatch,logs=activityPageLogs(page),total=logs.reduce((sum,log)=>sum+(Number(log.durationSec)||0),0);
  const pageNames=new Set([page.title,...(page.aliases||[])].map(name=>String(name).toLocaleLowerCase('ja-JP'))),activeLinked=!!(active&&(active.pageId===page.id||(!active.pageId&&pageNames.has(String(active.label||'').toLocaleLowerCase('ja-JP')))));
  const running=active?`<div class="activity-page-running"><span class="activity-page-running-label">🔴 ${esc(active.label||'作業')}を計測中</span><strong class="activity-page-clock" id="activityPageClock">${quickTimerClock(Date.now()-active.startedAt)}</strong></div>`:'';
  const editor=`<div class="activity-page-editor"><div class="activity-page-editor-grid"><div class="field"><label>絵文字</label><input class="activity-page-emoji-input" id="activityPageEmoji" type="text" maxlength="8" value="${esc(page.emoji)}" aria-label="ページの絵文字"></div><div class="field"><label>ページ名</label><input id="activityPageTitleInput" type="text" maxlength="80" value="${esc(page.title)}" placeholder="ページ名"></div></div><div class="field"><label>自由メモ</label><textarea id="activityPageBodyInput" maxlength="20000" placeholder="攻略、やりたいこと、関連リンクなど…">${esc(page.body)}</textarea></div><div class="activity-page-editor-actions"><button class="btn btn-p" type="button" data-action-click="saveActivityPage-3aa0811d">💾 保存</button><button class="btn btn-g" type="button" data-action-click="cancelActivityPageEdit-787493f9">キャンセル</button></div></div>`;
  const viewer=`<div class="activity-page-hero"><div class="activity-page-emoji">${esc(page.emoji)}</div><div class="activity-page-title">${esc(page.title)}</div><button class="btn btn-g activity-page-edit-btn" type="button" data-action-click="beginActivityPageEdit-c76d2612">✏️ 編集</button></div><div class="activity-page-body${page.body?'':' activity-page-empty'}">${page.body?activityPageBodyHtml(page.body):'このページはまだ空です。「編集」から攻略メモやリンクを残せます。'}</div><div class="activity-page-updated">更新 ${activityPageUpdatedLabel(page.updatedAt)}</div>`;
  const history=logs.length?logs.slice(0,8).map(log=>`<div class="activity-page-log"><time>${activityTimeLabel(log.endedAt||log.startedAt)}</time><b>${quickTimerDurationLabel(log.durationSec)}</b></div>`).join(''):'<p class="muted">この活動の計測記録はまだありません。</p>';
  const footer=active?`<div class="activity-page-footer"><button class="btn btn-g" type="button" data-action-click="closeActivityPage-1c3a52f5">← 計測画面へ</button><button class="btn btn-p" type="button" data-action-click="stopQuickTimerFromActivityPage-80e30f76">${activeLinked?'■ 停止して記録':'■ 現在の計測を停止'}</button></div>`:`<div class="activity-page-footer"><button class="btn btn-g" type="button" data-action-click="closeActivityPage-1c3a52f5">← ホームへ戻る</button></div>`;
  card.innerHTML=`<div class="activity-page-top"><button class="btn btn-g btn-sm" type="button" data-action-click="closeActivityPage-1c3a52f5">← 戻る</button><span class="activity-page-kicker">ACTIVITY PAGE</span></div>${running}${activityPageEditing?editor:viewer}<section class="activity-page-section"><h3>⏱️ この活動の記録</h3><div class="activity-page-stats"><div class="activity-page-stat"><b>${logs.length}</b><span>計測回数</span></div><div class="activity-page-stat"><b>${quickTimerDurationLabel(total)}</b><span>合計時間</span></div></div>${history}</section>${footer}`;
  if(active)startQuickTimerTicker();
}
function beginActivityPageEdit(){activityPageEditing=true;renderActivityPage();requestAnimationFrame(()=>document.getElementById('activityPageBodyInput')?.focus());}
function cancelActivityPageEdit(){activityPageEditing=false;renderActivityPage();}
function commitActivityPageEditor(){
  const page=activityPageById(selectedActivityPageId),titleInput=document.getElementById('activityPageTitleInput'),emojiInput=document.getElementById('activityPageEmoji'),bodyInput=document.getElementById('activityPageBodyInput');if(!page||!titleInput||!emojiInput||!bodyInput)return false;
  const title=titleInput.value.trim().slice(0,80);if(!title){toast('ページ名を入力してください');titleInput.focus();return false;}
  const conflict=activityPageForLabel(title);if(conflict&&conflict.id!==page.id){toast('同じ名前の活動ページがあります');titleInput.focus();return false;}
  const oldTitle=page.title;if(oldTitle!==title)page.aliases=[...new Set([...(page.aliases||[]),oldTitle])].filter(alias=>alias&&alias!==title).slice(-20);
  page.title=title;page.emoji=emojiInput.value.trim().slice(0,8)||activityPageDefaultEmoji(title);page.body=bodyInput.value.slice(0,20000);page.updatedAt=Date.now();
  if(D.activeStopwatch&&D.activeStopwatch.pageId===page.id){D.activeStopwatch.label=page.title;D.activeStopwatch.updatedAt=page.updatedAt;persistActiveStopwatch();}
  save();renderQuickTimer();renderActivityTimeline();return true;
}
function saveActivityPage(){if(!commitActivityPageEditor())return;activityPageEditing=false;renderActivityPage();toast('💾 活動ページを保存しました');}
function stopQuickTimerFromActivityPage(){if(activityPageEditing&&!commitActivityPageEditor())return;activityPageEditing=false;toggleQuickTimer();renderActivityPage();}
