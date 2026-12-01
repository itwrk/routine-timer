/* ============ 📅 Googleカレンダー連携 (GAS経由) ============ */
let calCache=null,calCacheAt=0;
const CAL_EVENT_COLORS={
  '1':'#a4bdfc','2':'#7ae7bf','3':'#dbadff','4':'#ff887c','5':'#fbd75b','6':'#ffb878',
  '7':'#46d6db','8':'#e1e1e1','9':'#5484ed','10':'#51b749','11':'#dc2127'
};
function calEventColor(ev){
  const raw=String(ev.colorHex||ev.backgroundColor||ev.color||'').trim();
  if(/^#[0-9a-f]{6}$/i.test(raw))return raw;
  const eventColor=CAL_EVENT_COLORS[String(ev.colorId||ev.eventColor||raw||'')];
  if(eventColor)return eventColor;
  const calendarColor=String(ev.calendarColor||'').trim();
  return /^#[0-9a-f]{6}$/i.test(calendarColor)?calendarColor:'#35e0ff';
}
function fmtEvDate(ms){
  const d=new Date(ms),now=new Date();
  const d0=new Date(now.getFullYear(),now.getMonth(),now.getDate());
  const days=Math.floor((new Date(d.getFullYear(),d.getMonth(),d.getDate())-d0)/864e5);
  const wd=['日','月','火','水','木','金','土'][d.getDay()];
  const label=days===0?'今日':days===1?'明日':`${d.getMonth()+1}/${d.getDate()}(${wd})`;
  return label;
}
async function loadCalEvents(force){
  const el=document.getElementById('calList');if(!el)return;
  const url=(D.settings.syncUrl||'').trim(),key=(D.settings.syncKey||'').trim();
  if(!url){el.textContent='同期設定（設定画面）をすると予定が表示されます';return;}
  if(!force&&calCache&&Date.now()-calCacheAt<5*60*1000){renderCalEvents();return;}
  el.textContent='読み込み中…';
  try{
    const res=await fetch(rvtGasURL(url)+'?key='+encodeURIComponent(key)+'&action=events');
    const j=await res.json();
    if(!j.ok){el.textContent='⚠️ 取得エラー（GASを新バージョンに更新した？）';return;}
    calCache=j.events||[];calCacheAt=Date.now();
    renderCalEvents();
  }catch(e){el.textContent='⚠️ 取得失敗（通信/GAS設定を確認）';}
}
function renderCalEvents(){
  const el=document.getElementById('calList');if(!el)return;
  if(!calCache||!calCache.length){el.textContent='直近7日間の予定はありません🎉';return;}
  el.innerHTML='';
  for(const ev of calCache.slice(0,12)){
    const d=new Date(ev.start);
    const time=ev.allDay?'終日':`${d.getHours()}:${String(d.getMinutes()).padStart(2,'0')}`;
    const row=document.createElement('div');
    row.className='cal-event';row.style.setProperty('--event-color',calEventColor(ev));
    row.innerHTML=`<span class="cal-event-color" aria-hidden="true"></span><span class="cal-event-date">${fmtEvDate(ev.start)}</span><span class="cal-event-time">${time}</span><span class="cal-event-title">${esc(ev.title||'(無題)')}</span>`;
    el.appendChild(row);
  }
}
const calPendingWrites=new Map();
let calLogMessage='';
function setCalLogStatus(message){
  calLogMessage=message;const el=document.getElementById('calLogStatus');if(el)el.textContent=message;
}
function logRecordToCalendar(log,kind='routine'){
  if(!log)return;
  const mode=D.settings.calLog||'auto',start=Number(log.startedAt),end=Number(log.endedAt);
  if(mode==='auto')return calAddEvent(log,start,end,kind);
  if(mode==='ask')askCalLog(log,start,end,kind);
}
function calRecordTitle(log,kind){
  if(kind==='lifelog')return `${log.emoji||'⏱️'} ${log.label||'無題'}`;
  const status=log.endType==='saved'?'・途中保存':log.status==='interrupted'?'・中断':'';
  return `🕹 ${log.routineName||log.routine||'ルーチン'}（${log.done||0}/${log.total||0}${status}）`;
}
function calAddEvent(log,startMs,endMs,kind='routine'){
  if(log.calendarRecordedAt)return Promise.resolve(true);
  const recordKey=`${kind}:${log.id}`,pending=calPendingWrites.get(recordKey);
  if(pending)return pending;
  const url=(D.settings.syncUrl||'').trim(),key=(D.settings.syncKey||'').trim();
  if(!url||!key){const message='📅 カレンダーへの反映には、設定で同期URLと合言葉を入力してください。記録はアプリに保存済みです。';setCalLogStatus(message);toast(message);return Promise.resolve(false);}
  const start=Number(startMs),end=Math.max(start+1000,Number(endMs));
  if(!Number.isFinite(start)||start<=0||!Number.isFinite(end))return Promise.resolve(false);
  const write=(async()=>{
    try{
      setCalLogStatus('📅 カレンダーに反映中…');
      const res=await fetch(rvtGasURL(url),{method:'POST',headers:{'Content-Type':'text/plain'},
        body:JSON.stringify({key,action:'addEvent',title:calRecordTitle(log,kind),start,end})});
      const j=await res.json();if(!res.ok||!j.ok)throw Error('calendar');
      const current=(kind==='lifelog'?D.stopwatchLogs:D.routineRunLogs).find(item=>item.id===log.id);
      log.calendarRecordedAt=Date.now();
      if(current){current.calendarRecordedAt=log.calendarRecordedAt;current.updatedAt=Date.now();save();}
      calCacheAt=0;setCalLogStatus('📅 カレンダーに記録しました');toast(calLogMessage);return true;
    }catch(e){
      const message='⚠️ カレンダーへの反映に失敗しました。記録はアプリに保存済みです。通信・同期設定・GASを確認してください。';
      setCalLogStatus(message);toast(message);return false;
    }finally{calPendingWrites.delete(recordKey);}
  })();
  calPendingWrites.set(recordKey,write);return write;
}
function askCalLog(log,startMs,endMs,kind='routine'){
  const bar=document.createElement('div');
  bar.style.cssText='position:fixed;left:50%;bottom:20px;transform:translateX(-50%);background:var(--card2);border:1px solid var(--cyan);border-radius:16px;padding:10px 14px;z-index:400;display:flex;flex-wrap:wrap;gap:10px;align-items:center;font-size:calc(13px * var(--text-scale));font-weight:700;box-shadow:0 0 18px rgba(53,224,255,.35);width:max-content;max-width:92vw';
  bar.innerHTML=`<span>📅 カレンダーに記録する？</span><button class="btn btn-c btn-sm">記録する</button><button class="btn btn-g btn-sm">やめる</button>`;
  const[ok,no]=bar.querySelectorAll('button');
  ok.onclick=()=>{calAddEvent(log,startMs,endMs,kind);bar.remove();};
  no.onclick=()=>bar.remove();
  document.body.appendChild(bar);
}
