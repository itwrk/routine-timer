/* ============ PROGRESS ============ */
function trackerDates(count=14){
  const dates=[];for(let i=count-1;i>=0;i--){const d=new Date();d.setHours(12,0,0,0);d.setDate(d.getDate()-i);dates.push(d);}return dates;
}
function habitTrackerStartKey(habit,logs){
  if(Number(habit&&habit.createdAt)>0)return localDateKey(new Date(habit.createdAt));
  const earliest=logs.map(log=>log.date).filter(Boolean).sort()[0];return earliest||today();
}
function habitScheduledOnDate(habit,date,startKey){
  const key=localDateKey(date);if(key<startKey)return false;if(!habit)return true;
  if(habit.scheduleMode==='date')return habit.showDate===key;
  if(habit.scheduleMode==='weekdays')return (habit.weekdays||[]).includes(date.getDay());
  return true;
}
function showHabitTrackerDetail(name,date,logs,scheduled,required=1){
  const detail=document.getElementById('habitTrackerDetail');if(!detail)return;
  logs=Array.isArray(logs)?logs:(logs?[logs]:[]);
  if(logs.length){detail.className='habit-tracker-detail';detail.innerHTML=`<strong>${esc(date.replace(/-/g,'/'))} ・ ${esc(name)} ・ ${logs.length}/${required}回</strong>${logs.sort((a,b)=>String(a.slot||'').localeCompare(String(b.slot||''))).map(log=>`<br>✅ ${log.slot?`予定 ${esc(log.slot)} ／ `:''}${esc(log.time||'完了時刻なし')}${log.memo?`<br>📝 ${esc(log.memo)}`:''}`).join('')}`;}
  else{detail.className='habit-tracker-detail';detail.innerHTML=`<strong>${esc(date.replace(/-/g,'/'))} ・ ${esc(name)}</strong><br>${scheduled?'・ 記録なし':'— この日は対象外'}`;}
  detail.scrollIntoView({block:'nearest'});
}
function renderHabitTracker(){
  const host=document.getElementById('habitTracker'),detail=document.getElementById('habitTrackerDetail');if(!host||!detail)return;
  host.innerHTML='';detail.innerHTML='';detail.className='';
  const dates=trackerDates(),start=localDateKey(dates[0]),logs=liveLogs(D.habitLogs).filter(log=>log.date>=start&&log.date<=today());
  const byHabit=new Map();for(const log of logs){const key=log.habitId||`name:${log.habitName||'削除済みの項目'}`;if(!byHabit.has(key))byHabit.set(key,[]);byHabit.get(key).push(log);}
  const currentIds=new Set(D.habits.map(h=>h.id)),rows=D.habits.map(h=>({id:h.id,name:h.name||'名前なし',habit:h,logs:byHabit.get(h.id)||[],deleted:false}));
  for(const[key,items]of byHabit)if(!currentIds.has(key))rows.push({id:key,name:(items[0].habitName||'削除済みの項目')+'（削除済み）',habit:null,logs:items,deleted:true});
  if(!rows.length){host.innerHTML='<p class="muted">毎日のチェック項目を追加すると、ここに足あとが育ちます。</p>';return;}
  const scroll=document.createElement('div');scroll.className='habit-tracker-scroll';
  scroll.tabIndex=0;scroll.setAttribute('role','region');scroll.setAttribute('aria-label','チェック履歴・横にスクロールできます');
  const table=document.createElement('table');table.className='habit-tracker-table';table.setAttribute('aria-label','項目ごとのチェック履歴（直近14日）');
  table.innerHTML=`<colgroup><col class="habit-name-col">${dates.map(()=>'<col>').join('')}</colgroup><thead><tr><th scope="col">チェック項目</th>${dates.map(date=>`<th scope="col" class="${localDateKey(date)===today()?'today':''}">${date.getMonth()+1}/${date.getDate()}<span>${WEEKDAY_LABELS[date.getDay()]}</span></th>`).join('')}</tr></thead>`;
  const body=document.createElement('tbody');
  for(const row of rows){
    const logsByDate=new Map();for(const log of row.logs){if(!logsByDate.has(log.date))logsByDate.set(log.date,[]);logsByDate.get(log.date).push(log);}
    const startKey=habitTrackerStartKey(row.habit,row.logs);
    const required=Math.max(1,(row.habit&&row.habit.times||[]).length);
    const tr=document.createElement('tr');
    const scheduledDays=dates.filter(date=>row.deleted?false:habitScheduledOnDate(row.habit,date,startKey)).length,completed=dates.reduce((sum,date)=>sum+Math.min(required,(logsByDate.get(localDateKey(date))||[]).length),0),expected=row.deleted?Math.max(1,completed):Math.max(required,scheduledDays*required);
    const heading=document.createElement('th');heading.scope='row';
    heading.innerHTML=`<span class="habit-track-name${row.deleted?' deleted':''}">${esc(row.name)}</span><span class="habit-track-score">${completed} / ${expected}</span>`;
    tr.appendChild(heading);
    for(const date of dates){
      const key=localDateKey(date),logs=logsByDate.get(key)||[],scheduled=row.deleted?false:habitScheduledOnDate(row.habit,date,startKey),complete=logs.length>=required,hasMemo=logs.some(log=>log.memo),cell=document.createElement('button');
      cell.type='button';cell.className='habit-track-cell'+(logs.length?(complete?' done':' partial')+(hasMemo?' note':''):(scheduled?'':' off'))+(key===today()?' today':'');
      cell.textContent=logs.length?(hasMemo?'📝':required>1?`${Math.min(required,logs.length)}/${required}`:'✓'):(scheduled?'·':'—');
      cell.setAttribute('aria-label',`${key} ${row.name} ${logs.length?`${Math.min(required,logs.length)}/${required}回完了${hasMemo?'、メモあり':''}`:(scheduled?'記録なし':'対象外')}`);
      cell.title=cell.getAttribute('aria-label');cell.onclick=()=>showHabitTrackerDetail(row.name,key,logs,scheduled,required);
      const td=document.createElement('td');td.appendChild(cell);tr.appendChild(td);
    }
    body.appendChild(tr);
  }
  table.appendChild(body);scroll.appendChild(table);host.appendChild(scroll);
}
function renderProg(){
  const li=levelInfo();
  renderInsights();
  renderRewardShop();
  document.getElementById('pRuns').textContent=liveLogs(D.routineRunLogs).length;
  document.getElementById('pNotes').textContent=liveLogs(D.personalNotes).length;
  document.getElementById('pChecks').textContent=liveLogs(D.habitLogs).length+liveLogs(D.todayTaskLogs).length;
  document.getElementById('pLevel').textContent=li.level;
  document.getElementById('pXpBar').style.width=(li.cur/li.need*100)+'%';
  document.getElementById('pXpText').textContent=`次のレベルまで あと ${li.need-li.cur} XP`;
  // heatmap 28 days
  const heat=document.getElementById('heat');heat.innerHTML='';
  const counts={};D.logs.forEach(g=>counts[g.date]=(counts[g.date]||0)+1);
  for(let i=27;i>=0;i--){
    const d=new Date();d.setDate(d.getDate()-i);
    const k=`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
    const n=counts[k]||0;
    const cell=document.createElement('div');
    cell.className='cell'+(n>=3?' c3':n===2?' c2':n===1?' c1':'');
    cell.title=`${k}：${n}回`;
    heat.appendChild(cell);
  }
  // logs
  const le=document.getElementById('logs');le.innerHTML='';
  if(!D.logs.length)le.innerHTML='<p class="muted">まだログがありません。まずは1回やってみよう！</p>';
  D.logs.slice(0,20).forEach(g=>{
    const d=document.createElement('div');d.className='lg';
    const durationSec=Number(g.durationSec)||Math.max(0,Number(g.durationMin)||0)*60;
    const durationLabel=durationSec<60?`${durationSec}秒`:`${Math.floor(durationSec/60)}分${durationSec%60?durationSec%60+'秒':''}`;
    const stepTimes=Array.isArray(g.stepTimes)?g.stepTimes:[];
    d.innerHTML=`<div class="lg-main"><span>${esc(g.date)} ${esc(g.time)}　${esc(g.routine)}</span><span>${esc(g.done)}/${esc(g.total)}${g.skips?` (⏭${esc(g.skips)})`:' 💎'} ・ ⏱${durationLabel}</span></div>${stepTimes.length?`<div class="log-step-times">${stepTimes.map(s=>`<span class="log-step-time${s.mode==='countup'?' countup':''}">${s.mode==='countup'?'⏱ ':''}${esc(s.name)} ${Math.max(0,Number(s.actualSec)||0)}秒</span>`).join('')}</div>`:''}`;
    le.appendChild(d);
  });
  const hle=document.getElementById('habitLogs');hle.innerHTML='';
  const checkLogs=liveLogs(D.habitLogs).map(g=>({name:g.habitName||'削除済みの習慣',date:g.date,time:g.time||'',stamp:g.completedAt||0,label:g.slot?`毎日・予定${g.slot}`:'毎日',done:true,memo:g.memo||''}));
  for(const log of liveLogs(D.todayTaskLogs))checkLogs.push({name:log.taskName||'削除済みの項目',date:log.date,time:log.time||'',stamp:log.completedAt||0,label:'今日だけ',done:true,memo:log.memo||''});
  for(const task of D.todayTasks)if(!D.todayTaskLogs.some(g=>!g.deletedAt&&g.taskId===task.id&&g.date===task.date))checkLogs.push({name:task.name,date:task.date,time:'',stamp:task.createdAt||0,label:'今日だけ',done:false,memo:''});
  if(!checkLogs.length)hle.innerHTML='<p class="muted">まだチェックリストログがありません。</p>';
  checkLogs.sort((a,b)=>b.stamp-a.stamp).slice(0,30).forEach(g=>{
    const d=document.createElement('div');d.className='habit-log-row';
    d.innerHTML=`<span>${g.done?'✅':'⬜'} ${esc(g.name)} <small class="muted">${esc(g.label)}</small>${g.memo?`<br><small>📝 ${esc(g.memo)}</small>`:''}</span><span class="when">${esc(g.date)} ${esc(g.time)}</span>`;
    hle.appendChild(d);
  });
  renderHabitTracker();
}
