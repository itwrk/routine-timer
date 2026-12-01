/* ============ HOME ============ */
function renderHome(){
  renderBoredomCards();
  renderLifeLogIndicator();
  document.getElementById('hStreak').textContent=streak();
  document.getElementById('hLevel').textContent=levelInfo().level;
  const el=document.getElementById('routineList');el.innerHTML='';
  renderPersonalNotes();
  renderMoodButtons();
  renderMoodIntensityPicker();
  renderMoodActivityPicker();
  renderHabits();
  renderActivityTimeline();
  renderJourneyCard();
  renderAiComment();
  renderNotionWorkspace();
  if(!D.routines.length)el.innerHTML='<div class="card muted">まだルーチンがありません。「記録」画面から作ってみよう！</div>';
  const sorted=[...D.routines].sort((a,b)=>(b.lastRun||0)-(a.lastRun||0));
  for(const r of sorted){
    const total=r.steps.reduce((a,s)=>a+(Number(s.sec)||0),0);
    const stepNames=r.steps.length?r.steps.map(s=>`${s.emoji||'✅'} ${s.name||'名前なしステップ'}`).join(' ・ '):'ステップ未登録';
    const div=document.createElement('div');div.className='card rcard';div.tabIndex=0;div.setAttribute('role','button');div.setAttribute('aria-label',`${r.name||'名前なしルーチン'}を選択`);
    div.innerHTML=`<div class="em">${esc(r.emoji||'📝')}</div>
      <div class="info"><div class="rcard-titleline"><div class="name">${esc(r.name||'名前なしルーチン')}</div><span class="duration">約${Math.round(total/60)}分</span></div>
      <div class="stepnames" title="${esc(stepNames)}">${esc(stepNames)}</div></div>
      <button class="edit-btn rescue-btn" type="button" title="動き出しを手伝う" aria-label="${esc(r.name||'ルーチン')}：今は重い">今は重い</button>
      <button class="edit-btn routine-edit-btn" type="button" title="編集" aria-label="${esc(r.name||'ルーチン')}を編集">✏️</button>`;
    div.onclick=()=>startRun(r.id,{paused:true});
    div.onkeydown=e=>{if(e.target===div&&(e.key==='Enter'||e.key===' ')){e.preventDefault();startRun(r.id,{paused:true});}};
    div.querySelector('.rescue-btn').onclick=e=>{e.stopPropagation();openRescue(r.id);};
    div.querySelector('.routine-edit-btn').onclick=e=>{e.stopPropagation();openEdit(r.id);};
    el.appendChild(div);
  }
  const hc=document.getElementById('hitokotoChips');hc.innerHTML='';
  document.getElementById('aiToneInput').value=D.settings.aiTone||'';
  loadCalEvents();
  if(!document.getElementById('notionTaskCard')?.hidden)loadNotionTasks();
  D.hitokoto.forEach((t,i)=>{
    const c=document.createElement('span');c.className='txtchip';
    c.innerHTML=`${esc(t)}<button title="削除">✕</button>`;
    c.querySelector('button').onclick=()=>{D.hitokoto.splice(i,1);save();renderHome();};
    hc.appendChild(c);
  });
}
let quickTimerInterval=null,quickTimerSaveTm=null;
let selectedActivityPageId=null,activityPageEditing=false;
