function habitDateAnchor(habit,now=new Date()){
  if((habit.times||[]).length)return new Date(now);
  const window=habitTimeWindow(habit),start=timeMinutes(window.startTime),end=timeMinutes(window.endTime);
  const current=now.getHours()*60+now.getMinutes(),anchor=new Date(now);
  if(start!==null&&end!==null&&start>end&&current<end)anchor.setDate(anchor.getDate()-1);
  return anchor;
}
function habitTargetDate(habit,now=new Date()){return localDateKey(habitDateAnchor(habit,now));}
function habitLogForToday(habit,now=new Date(),slot=''){
  const date=habitTargetDate(habit,now);
  const times=habit.times||[],first=times[0]||'';
  return D.habitLogs.filter(g=>!g.deletedAt&&g.habitId===habit.id&&g.date===date&&(slot?g.slot===slot||(!g.slot&&slot===first):!g.slot)).sort((a,b)=>(Number(!!b.memo)-Number(!!a.memo))||((b.completedAt||0)-(a.completedAt||0)))[0]||null;
}
function todayTaskLog(id,date=today()){return D.todayTaskLogs.filter(g=>!g.deletedAt&&g.taskId===id&&g.date===date).sort((a,b)=>(Number(!!b.memo)-Number(!!a.memo))||((b.completedAt||0)-(a.completedAt||0)))[0]||null;}
const WEEKDAY_LABELS=['日','月','火','水','木','金','土'];
function localDateKey(d){return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;}
function timeMinutes(value){
  const m=/^(\d{2}):(\d{2})$/.exec(value||'');
  return m?Number(m[1])*60+Number(m[2]):null;
}
function habitTimeWindow(habit){
  const preset=habitPresetById(habit.timePreset);
  return preset&&preset.id!=='custom'?preset:habit;
}
function habitVisibleAt(habit,now=new Date()){
  const anchor=habitDateAnchor(habit,now);
  if(!(habit.times||[]).length){
    const window=habitTimeWindow(habit);
    const start=timeMinutes(window.startTime),end=timeMinutes(window.endTime);
    const current=now.getHours()*60+now.getMinutes();
    const overnight=start!==null&&end!==null&&start>end;
    if(start!==null&&end!==null){
      if(start!==end){
        const inWindow=overnight?(current>=start||current<end):(current>=start&&current<end);
        if(!inWindow)return false;
      }
    }else{
      if(start!==null&&current<start)return false;
      if(end!==null&&current>=end)return false;
    }
  }
  if(habit.scheduleMode==='date')return habit.showDate===localDateKey(anchor);
  if(habit.scheduleMode==='weekdays')return (habit.weekdays||[]).includes(anchor.getDay());
  return true;
}
function habitWindowLabel(habit){
  const preset=habitPresetById(habit.timePreset);
  if(preset&&preset.id!=='custom')return preset.label;
  const window=habitTimeWindow(habit);
  if(window.startTime&&window.startTime===window.endTime)return '';
  const start=timeHour(window.startTime),end=timeHour(window.endTime);
  if(start!==''&&end!=='')return `${start}時〜${end}時`;
  if(start!=='')return `${start}時〜`;
  if(end!=='')return `〜${end}時`;
  return '';
}
function timeHour(value){
  const match=/^(\d{1,2})/.exec(String(value||''));
  return match&&Number(match[1])>=0&&Number(match[1])<=23?String(Number(match[1])):'';
}
function hourTime(value){return value===''?'':String(value).padStart(2,'0')+':00';}
function hourOptions(current){
  const selected=timeHour(current);
  let html=`<option value=""${selected===''?' selected':''}>指定なし</option>`;
  for(let hour=0;hour<24;hour++)html+=`<option value="${hour}"${selected===String(hour)?' selected':''}>${hour}時</option>`;
  return html;
}
function habitTimePresetOptions(current){
  return HABIT_TIME_PRESETS.map(p=>`<option value="${p.id}"${p.id===current?' selected':''}>${p.optionLabel}</option>`).join('');
}
function habitDayLabel(habit){
  if(habit.scheduleMode==='weekdays')return (habit.weekdays||[]).map(d=>WEEKDAY_LABELS[d]).join('・')+'曜';
  if(habit.scheduleMode==='date')return habit.showDate?habit.showDate.replace(/-/g,'/'):'日付未設定';
  return '毎日';
}
function habitScheduleLabel(habit){
  const label=habitDayLabel(habit);
  if((habit.times||[]).length)return `${label} ${(habit.times||[]).join('・')}`;
  const windowLabel=habitWindowLabel(habit);
  return windowLabel?`${label} ${windowLabel}`:`${label} 終日`;
}
function safeHabitUrl(value){
  const raw=String(value||'').trim();if(!raw)return '';
  try{
    const url=new URL(/^[a-z][a-z\d+.-]*:/i.test(raw)?raw:'https://'+raw);
    return url.protocol==='http:'||url.protocol==='https:'?url.href:'';
  }catch(e){return '';}
}
const CHECK_POINTS=5;
// 項目のメモは完了ログと分け、既存の guide をそのまま使う。
const checkItemMemoOpen=new Set(),checkItemMemoDrafts=new Map();
function appendCheckItemMemo(item,entry,isTask=false){
  const key=`${isTask?'task':'habit'}:${entry.id}`,details=document.createElement('div'),summary=document.createElement('button');
  details.className='habit-item-memo';details.id=`check-memo-${uid()}`;
  details.innerHTML=`<div class="habit-memo-content"></div>`;
  const content=details.querySelector('.habit-memo-content');
  summary.type='button';summary.className='habit-memo-toggle';summary.setAttribute('aria-controls',details.id);
  summary.setAttribute('aria-label',`${entry.name}のメモ表示`);
  const updateSummary=()=>{const open=checkItemMemoOpen.has(key);details.hidden=!open;summary.setAttribute('aria-expanded',String(open));summary.textContent=open?'📖 メモを閉じる':'📖 メモ表示';};
  summary.onclick=()=>{if(checkItemMemoOpen.has(key))checkItemMemoOpen.delete(key);else checkItemMemoOpen.add(key);updateSummary();};
  function renderContent(){
    if(checkItemMemoDrafts.has(key)){
      content.innerHTML=`<div class="habit-memo-editor"><textarea maxlength="2000" aria-label="${esc(entry.name)}のメモ" placeholder="この項目について覚えておきたいこと">${esc(checkItemMemoDrafts.get(key))}</textarea><div class="habit-memo-actions"><button class="btn btn-c btn-sm habit-memo-save" type="button">💾 保存</button><button class="btn btn-g btn-sm habit-memo-cancel" type="button">キャンセル</button></div></div>`;
      const input=content.querySelector('textarea');input.oninput=()=>checkItemMemoDrafts.set(key,input.value);
      content.querySelector('.habit-memo-cancel').onclick=()=>{checkItemMemoDrafts.delete(key);renderContent();};
      content.querySelector('.habit-memo-save').onclick=()=>{
        const current=(isTask?D.todayTasks:D.habits).find(value=>value.id===entry.id);
        if(!current){checkItemMemoDrafts.delete(key);renderHabits();renderRunHabits();toast('⚠️ 項目が更新されました。もう一度開いてください');return;}
        current.guide=input.value.trim().slice(0,2000);checkItemMemoDrafts.delete(key);save();renderHabits();renderRunHabits();toast('💾 項目のメモを保存しました');
      };
    }else{
      const guide=String(entry.guide||'');
      content.innerHTML=`<div class="habit-memo-text${guide?'':' muted'}">${guide?esc(guide):'メモはまだありません。'}</div><button class="habit-memo-edit" type="button">${guide?'✏️ 編集':'＋ メモを書く'}</button>`;
      content.querySelector('.habit-memo-edit').onclick=()=>{checkItemMemoDrafts.set(key,guide);renderContent();content.querySelector('textarea').focus();};
    }
  }
  updateSummary();renderContent();item.querySelector('.habit-row,.habit-multi-head').appendChild(summary);item.appendChild(details);
}
function habitMultiIndicator(completed,total){
  const color=completed===total?'var(--mint)':`hsl(${Math.round(40+100*(completed-1)/Math.max(1,total-1))},65%,30%)`;
  return `<span class="habit-multi-check${completed?' has-progress':''}" style="--habit-progress-color:${color}" role="img" aria-label="${total}回中${completed}回完了">${completed?'✓':''}</span>`;
}
function renderHabits(){
  const list=document.getElementById('habitList');
  if(!list)return;
  list.innerHTML='';
  const taskList=document.getElementById('todayTaskList');taskList.innerHTML='';
  const completedList=document.getElementById('completedHabitList');completedList.innerHTML='';
  const completedItems=[];
  const appendItem=(item,parent,completedAt=null)=>{
    if(completedAt!==null){item.classList.add('completed');completedItems.push({item,completedAt});}
    else parent.appendChild(item);
  };
  const {visibleHabits,todays,done,total}=todayChecklistState();
  document.getElementById('habitScore').textContent=`${done} / ${total}`;
  document.getElementById('habitBarFill').style.width=(total?done/total*100:0)+'%';
  if(!visibleHabits.length&&!todays.length)list.innerHTML=`<p class="muted" style="padding:5px 0">${D.habits.length?'今は表示条件に合う項目がありません。':'下から今日やることを追加できます。'}</p>`;
  for(const habit of visibleHabits){
    const slots=habit.times||[];
    if(slots.length){
      const logs=slots.map(slot=>habitLogForToday(habit,new Date(),slot)),completed=logs.filter(Boolean).length;
      const item=document.createElement('div');item.className='habit-item habit-multi';
      const link=safeHabitUrl(habit.link);
      item.innerHTML=`<div class="habit-multi-head">${habitMultiIndicator(completed,slots.length)}<span class="habit-name" title="${esc(habit.name)}">${esc(habit.name)}</span><div class="habit-slot-list" role="group" aria-label="${esc(habit.name)}の時間別チェック"></div><span class="habit-multi-progress">${completed}/${slots.length}</span>${link?`<a class="habit-link" href="${esc(link)}" target="_blank" rel="noopener noreferrer" aria-label="${esc(habit.name)}の関連リンクを開く">🔗</a>`:''}</div>`;
      const slotList=item.querySelector('.habit-slot-list');
      const orderedSlots=slots.map((slot,index)=>({slot,log:logs[index]})).sort((a,b)=>Number(!!a.log)-Number(!!b.log)||(a.log?.completedAt||0)-(b.log?.completedAt||0));
      orderedSlots.forEach(({slot,log})=>{
        const btn=document.createElement('button');btn.type='button';btn.className='habit-slot-toggle'+(log?' done':'');btn.setAttribute('aria-pressed',log?'true':'false');btn.setAttribute('aria-label',`${habit.name} ${slot}を${log?'未完了に戻す':'完了にする'}`);btn.innerHTML=`<span class="habit-slot-check">✓</span><span class="habit-slot-label">${esc(slot)}</span>${log?`<span class="habit-slot-done-time">${esc(log.time)}</span>`:''}`;btn.onclick=()=>toggleHabit(habit,slot);slotList.appendChild(btn);
      });
      appendCheckItemMemo(item,habit);
      appendItem(item,list,completed===slots.length?Math.max(...logs.map(log=>Number(log.completedAt)||0)):null);continue;
    }
    const log=habitLogForToday(habit);
    const item=document.createElement('div');item.className='habit-item';
    const link=safeHabitUrl(habit.link);
    item.innerHTML=`<div class="habit-row${log?' done':''}"><button class="habit-toggle-area" type="button" aria-pressed="${log?'true':'false'}" aria-label="${esc(habit.name)}を${log?'未完了に戻す':'完了にする'}"><span class="habit-check">✓</span><span class="habit-main"><span class="habit-name">${esc(habit.name)}</span></span></button>${link?`<a class="habit-link" href="${esc(link)}" target="_blank" rel="noopener noreferrer" aria-label="${esc(habit.name)}の関連リンクを開く">🔗</a>`:''}${log?`<span class="habit-time">${esc(log.time)}</span>`:''}</div>`;
    item.querySelector('.habit-toggle-area').onclick=()=>toggleHabit(habit);
    appendCheckItemMemo(item,habit);appendItem(item,list,log?Number(log.completedAt)||0:null);
  }
  for(const task of todays){
    const log=todayTaskLog(task.id),key=`task:${task.id}`;
    const item=document.createElement('div');item.className='habit-item';
    item.innerHTML=`<div class="habit-row${log?' done':''}"><button class="habit-toggle-area" type="button" aria-pressed="${log?'true':'false'}" aria-label="${esc(task.name)}を${log?'未完了に戻す':'完了にする'}"><span class="habit-check">✓</span><span class="habit-name">${esc(task.name)}</span></button>${log?`<span class="habit-time">${esc(log.time)}</span>`:''}<button class="habit-del" type="button" title="今日の項目を削除" aria-label="${esc(task.name)}を削除">✕</button></div>`;
    item.querySelector('.habit-toggle-area').onclick=()=>toggleTodayTask(task);
    item.querySelector('.habit-del').onclick=e=>twoTap(e.currentTarget,'削除？',()=>{
      D.todayTasks=D.todayTasks.filter(t=>t.id!==task.id);checkItemMemoOpen.delete(key);checkItemMemoDrafts.delete(key);save();renderHabits();toast('🗑 今日の項目を削除しました');
    });
    appendCheckItemMemo(item,task,true);appendItem(item,taskList,log?Number(log.completedAt)||0:null);
  }
  completedItems.sort((a,b)=>a.completedAt-b.completedAt).forEach(({item})=>completedList.appendChild(item));
}
function todayChecklistState(now=new Date()){
  const visibleHabits=D.habits.filter(h=>habitVisibleAt(h,now));
  const todays=D.todayTasks.filter(t=>t.date===today());
  const habitTotal=visibleHabits.reduce((sum,h)=>sum+Math.max(1,(h.times||[]).length),0);
  const habitDone=visibleHabits.reduce((sum,h)=>sum+((h.times||[]).length?(h.times||[]).filter(slot=>habitLogForToday(h,now,slot)).length:Number(!!habitLogForToday(h,now))),0);
  const done=habitDone+todays.filter(t=>todayTaskLog(t.id)).length;
  return{visibleHabits,todays,done,total:habitTotal+todays.length};
}
function renderRunHabits(){
  const card=document.getElementById('runHabitCard');if(!card)return;
  const {visibleHabits,todays,done,total}=todayChecklistState();
  card.innerHTML=`<div class="habit-head"><h2>✅ 今日のチェックリスト</h2><span class="habit-score">${done} / ${total}</span></div><div class="habit-bar"><div style="width:${total?done/total*100:0}%"></div></div><div class="run-habit-list"></div>`;
  const list=card.querySelector('.run-habit-list');
  if(!visibleHabits.length&&!todays.length){list.innerHTML=`<p class="muted run-daily-checklist-empty">${D.habits.length?'今は表示条件に合う項目がありません。':'今日の項目はまだありません。'}</p>`;return;}
  for(const habit of visibleHabits){
    const slots=habit.times||[];
    if(slots.length){
      const logs=slots.map(slot=>habitLogForToday(habit,new Date(),slot)),completed=logs.filter(Boolean).length;
      const item=document.createElement('div');item.className='habit-item habit-multi';
      item.innerHTML=`<div class="habit-multi-head">${habitMultiIndicator(completed,slots.length)}<span class="habit-name">${esc(habit.name)}</span><span class="habit-multi-progress">${completed}/${slots.length}</span></div><div class="habit-slot-list"></div>`;
      const slotList=item.querySelector('.habit-slot-list');
      slots.forEach((slot,index)=>{
        const log=logs[index],btn=document.createElement('button');btn.type='button';btn.className='habit-slot-toggle'+(log?' done':'');btn.setAttribute('aria-pressed',log?'true':'false');btn.setAttribute('aria-label',`${habit.name} ${slot}を${log?'未完了に戻す':'完了にする'}`);btn.innerHTML=`<span class="habit-slot-check">✓</span><span class="habit-slot-label">${esc(slot)}</span>${log?`<span class="habit-slot-done-time">${esc(log.time)}</span>`:''}`;btn.onclick=()=>toggleHabit(habit,slot);slotList.appendChild(btn);
      });
      appendCheckItemMemo(item,habit);list.appendChild(item);continue;
    }
    const log=habitLogForToday(habit),item=document.createElement('div');item.className='habit-item';
    item.innerHTML=`<div class="habit-row${log?' done':''}"><button class="habit-toggle-area" type="button" aria-pressed="${log?'true':'false'}" aria-label="${esc(habit.name)}を${log?'未完了に戻す':'完了にする'}"><span class="habit-check">✓</span><span class="habit-name">${esc(habit.name)}</span></button>${log?`<span class="habit-time">${esc(log.time)}</span>`:''}</div>`;
    item.querySelector('.habit-toggle-area').onclick=()=>toggleHabit(habit);appendCheckItemMemo(item,habit);list.appendChild(item);
  }
  for(const task of todays){
    const log=todayTaskLog(task.id),item=document.createElement('div');item.className='habit-item';
    item.innerHTML=`<div class="habit-row${log?' done':''}"><button class="habit-toggle-area" type="button" aria-pressed="${log?'true':'false'}" aria-label="${esc(task.name)}を${log?'未完了に戻す':'完了にする'}"><span class="habit-check">✓</span><span class="habit-name">${esc(task.name)}</span></button><span class="today-badge">今日だけ</span>${log?`<span class="habit-time">${esc(log.time)}</span>`:''}</div>`;
    item.querySelector('.habit-toggle-area').onclick=()=>toggleTodayTask(task);appendCheckItemMemo(item,task,true);list.appendChild(item);
  }
}
function addHabit(){
  const input=document.getElementById('habitInput');
  const name=input.value.trim();
  if(!name){toast('✅ 習慣を入力してください');return;}
  const habit=normalizeHabit({id:uid(),name,createdAt:Date.now()});D.habits.push(habit);input.value='';habitEditId=habit.id;save();renderHabitManager();toast('🌱 項目を追加しました');
}
function toggleHabit(habit,slot=''){
  const now=new Date(),date=habitTargetDate(habit,now),old=habitLogForToday(habit,now,slot),first=(habit.times||[])[0]||'';
  if(old){
    for(const log of D.habitLogs)if(!log.deletedAt&&log.habitId===habit.id&&log.date===date&&(slot?log.slot===slot||(!log.slot&&slot===first):!log.slot))tombstoneLog(D.habitLogs,log.id);
    save();renderHabits();renderRunHabits();renderActivityTimeline();toast('↩️ チェックを戻しました（獲得済みポイントはそのまま）');return;
  }
  const history=D.habitLogs.filter(g=>g&&g.habitId===habit.id&&g.date===date&&(slot?g.slot===slot||(!g.slot&&slot===first):!g.slot)).sort((a,b)=>(Number(!!b.memo)-Number(!!a.memo))||((b.completedAt||0)-(a.completedAt||0))||((b.updatedAt||0)-(a.updatedAt||0)));
  const stamp=now.getTime(),sourceId=slot?`habit:${habit.id}:${date}:${slot}`:`habit:${habit.id}:${date}`,gain=awardRewardPoints(CHECK_POINTS,sourceId,`チェック：${habit.name}${slot?` ${slot}`:''}`,stamp);
  const logId=`habit-day-${stableHash(slot?`${habit.id}|${date}|${slot}`:`${habit.id}|${date}`)}`,data=normalizeHabitLog({id:logId,habitId:habit.id,habitName:habit.name,date,slot,time:now.toTimeString().slice(0,5),completedAt:stamp,memo:history[0]?.memo||'',updatedAt:stamp,deletedAt:null}),existing=D.habitLogs.find(log=>log.id===logId);
  if(existing)Object.assign(existing,data);else D.habitLogs.unshift(data);
  if(D.habitLogs.length>2000)D.habitLogs.length=2000;
  save();renderHabits();renderRunHabits();renderActivityTimeline();sfxDone();if(gain)pointPop(gain,'✅');toast(`✅ 記録しました！${gain?` +${gain}pt`:''}`);
}
function addTodayTask(){
  const input=document.getElementById('todayTaskInput');
  const name=input.value.trim();
  if(!name){toast('✅ 今日やることを入力してください');return;}
  D.todayTasks.push({id:uid(),name,guide:'',date:today(),createdAt:Date.now()});
  input.value='';save();renderHabits();toast('☀️ 今日の項目を追加しました');
}
function toggleTodayTask(task){
  const old=todayTaskLog(task.id,task.date);
  if(old){
    for(const log of D.todayTaskLogs)if(!log.deletedAt&&log.taskId===task.id&&log.date===task.date)tombstoneLog(D.todayTaskLogs,log.id);
    save();renderHabits();renderRunHabits();renderActivityTimeline();toast('↩️ チェックを戻しました（獲得済みポイントはそのまま）');return;
  }
  const history=D.todayTaskLogs.filter(g=>g&&g.taskId===task.id&&g.date===task.date).sort((a,b)=>(Number(!!b.memo)-Number(!!a.memo))||((b.completedAt||0)-(a.completedAt||0))||((b.updatedAt||0)-(a.updatedAt||0)));
  const now=new Date(),stamp=now.getTime(),sourceId=`task:${task.id}:${task.date}`,gain=awardRewardPoints(CHECK_POINTS,sourceId,`今日の項目：${task.name}`,stamp);
  const logId=`task-day-${stableHash(`${task.id}|${task.date}`)}`,data=normalizeTodayTaskLog({id:logId,taskId:task.id,taskName:task.name,date:task.date,time:now.toTimeString().slice(0,5),completedAt:stamp,memo:history[0]?.memo||'',updatedAt:stamp,deletedAt:null}),existing=D.todayTaskLogs.find(log=>log.id===logId);
  if(existing)Object.assign(existing,data);else D.todayTaskLogs.unshift(data);
  if(D.todayTaskLogs.length>2000)D.todayTaskLogs.length=2000;
  save();renderHabits();renderRunHabits();renderActivityTimeline();sfxDone();if(gain)pointPop(gain,'✅');toast(`✅ 今日の項目を記録しました！${gain?` +${gain}pt`:''}`);
}
