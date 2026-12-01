/* ============ 📓 Notionタスク表示 (同期GAS経由) ============ */
const NOTION_TASK_LIMIT=5,NOTION_TASK_TTL=5*60*1000;
let notionTaskCache=null,notionTaskCacheAt=0,notionTaskCacheSource='',notionTaskLoading=null;
function safeNotionUrl(value){
  const raw=String(value||'').trim();if(!raw)return'';
  try{
    const url=new URL(raw),host=url.hostname.toLowerCase();
    const notionHost=host==='notion.com'||host.endsWith('.notion.com')||host==='notion.so'||host.endsWith('.notion.so')||host==='notion.site'||host.endsWith('.notion.site');
    return url.protocol==='https:'&&notionHost?url.href:'';
  }catch(e){return'';}
}
function notionTaskPriorityClass(value){
  const p=String(value||'');
  if(p.includes('高')||p.includes('🔴'))return'priority-high';
  if(p.includes('中')||p.includes('🟡'))return'priority-mid';
  if(p.includes('低')||p.includes('🟢'))return'priority-low';
  return'priority-none';
}
function notionDueInfo(value){
  const raw=String(value||''),m=raw.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if(!m)return{label:'期限なし',className:''};
  const due=new Date(+m[1],+m[2]-1,+m[3]),now=new Date(),base=new Date(now.getFullYear(),now.getMonth(),now.getDate());
  const days=Math.round((due-base)/864e5),short=`${+m[2]}/${+m[3]}`;
  if(days<0)return{label:`期限超過 ${short}`,className:'overdue'};
  if(days===0)return{label:'今日',className:'today'};
  if(days===1)return{label:'明日',className:'soon'};
  return{label:short,className:days<=7?'soon':''};
}
function notionTaskTime(ms){
  const d=new Date(ms);return`${d.getHours()}:${String(d.getMinutes()).padStart(2,'0')}`;
}
function setNotionTaskLoading(loading){
  const btn=document.getElementById('notionTaskRefresh');if(!btn)return;
  btn.classList.toggle('loading',!!loading);btn.disabled=!!loading;btn.setAttribute('aria-busy',loading?'true':'false');
}
function renderNotionTaskSetup(message){
  const list=document.getElementById('notionTaskList'),count=document.getElementById('notionTaskCount'),fresh=document.getElementById('notionTaskFreshness'),footer=document.getElementById('notionTaskFooter');
  if(!list)return;
  count.hidden=true;fresh.textContent='';fresh.classList.remove('error');footer.hidden=true;footer.innerHTML='';list.innerHTML='';
  const state=document.createElement('div');state.className='notion-state';state.textContent=message;
  const btn=document.createElement('button');btn.className='text-link';btn.type='button';btn.textContent='設定へ →';btn.onclick=()=>openManage('sync');
  state.appendChild(btn);list.appendChild(state);
}
function renderNotionTasks(statusText='',statusError=false){
  const list=document.getElementById('notionTaskList'),count=document.getElementById('notionTaskCount'),fresh=document.getElementById('notionTaskFreshness'),footer=document.getElementById('notionTaskFooter');
  if(!list||!notionTaskCache)return;
  const tasks=notionTaskCache.tasks,total=Math.max(tasks.length,notionTaskCache.total||0),shown=tasks.slice(0,NOTION_TASK_LIMIT);
  count.textContent=`${total}件`;count.hidden=false;
  fresh.textContent=statusText||`${notionTaskTime(notionTaskCacheAt)}更新`;fresh.classList.toggle('error',!!statusError);
  list.innerHTML='';
  if(!shown.length){const state=document.createElement('div');state.className='notion-state';state.textContent='🎉 春香ボールのタスクはありません';list.appendChild(state);}
  for(const task of shown){
    const url=safeNotionUrl(task.url),row=document.createElement(url?'a':'div'),due=notionDueInfo(task.due),priority=String(task.priority||'').trim();
    row.className=`notion-task ${notionTaskPriorityClass(priority)}`;
    if(url){row.href=url;row.target='_blank';row.rel='noopener noreferrer';row.setAttribute('aria-label',`${task.title}をNotionで開く`);}
    const accent=document.createElement('span');accent.className='notion-task-accent';accent.setAttribute('aria-hidden','true');
    const main=document.createElement('span');main.className='notion-task-main';
    const title=document.createElement('span');title.className='notion-task-title';title.textContent=task.title||'(無題)';main.appendChild(title);
    const meta=document.createElement('span');meta.className='notion-task-meta';
    const dueTag=document.createElement('span');dueTag.className=`notion-task-tag notion-due ${due.className}`;dueTag.textContent=due.label;meta.appendChild(dueTag);
    if(priority){const priorityTag=document.createElement('span');priorityTag.className='notion-task-tag';priorityTag.textContent=priority;meta.appendChild(priorityTag);}
    main.appendChild(meta);
    const open=document.createElement('span');open.className='notion-task-open';open.textContent=url?'↗':'';open.setAttribute('aria-hidden','true');
    row.append(accent,main,open);list.appendChild(row);
  }
  footer.innerHTML='';
  const more=Math.max(0,total-shown.length),dbUrl=safeNotionUrl(notionTaskCache.databaseUrl);
  if(more){const moreEl=document.createElement('span');moreEl.className='notion-more';moreEl.textContent=`ほか${more}件`;footer.appendChild(moreEl);}
  if(dbUrl){const link=document.createElement('a');link.className='text-link';link.href=dbUrl;link.target='_blank';link.rel='noopener noreferrer';link.textContent='Notionですべて見る →';footer.appendChild(link);}
  footer.hidden=!footer.childElementCount;
}
function loadNotionTasks(force=false){
  const list=document.getElementById('notionTaskList');if(!list)return Promise.resolve();
  const url=(D.settings.syncUrl||'').trim(),key=(D.settings.syncKey||'').trim();
  if(!url||!key){notionTaskCache=null;notionTaskCacheAt=0;notionTaskCacheSource='';renderNotionTaskSetup('同期URLと合言葉を設定すると、Notionタスクを表示できます。');return Promise.resolve();}
  const source=stableHash(url+'\n'+key);
  if(notionTaskCacheSource&&notionTaskCacheSource!==source){notionTaskCache=null;notionTaskCacheAt=0;notionTaskCacheSource='';}
  if(!force&&notionTaskCache&&Date.now()-notionTaskCacheAt<NOTION_TASK_TTL){renderNotionTasks();return Promise.resolve();}
  if(notionTaskLoading)return notionTaskLoading;
  setNotionTaskLoading(true);
  if(notionTaskCache){const fresh=document.getElementById('notionTaskFreshness');fresh.textContent='更新中…';fresh.classList.remove('error');}
  else list.innerHTML='<div class="notion-state">Notionからタスクを読み込み中…</div>';
  notionTaskLoading=(async()=>{
    let timeoutId=null;
    try{
      const api=new URL(rvtGasURL(url));api.searchParams.set('key',key);api.searchParams.set('action','notionTasks');
      const controller=typeof AbortController==='function'?new AbortController():null;
      if(controller)timeoutId=setTimeout(()=>controller.abort(),15000);
      const res=await fetch(api.toString(),controller?{signal:controller.signal}:undefined);
      if(!res.ok)throw Object.assign(new Error('http'),{code:'network'});
      const j=await res.json();
      if(!j.ok)throw Object.assign(new Error('api'),{code:String(j.error||'api')});
      if(!Array.isArray(j.tasks))throw Object.assign(new Error('upgrade'),{code:'upgrade'});
      const tasks=j.tasks.map(task=>({
        id:String(task&&task.id||'').slice(0,80),
        title:String(task&&task.title||'(無題)').slice(0,240),
        priority:String(task&&task.priority||'').slice(0,40),
        due:String(task&&task.due||'').slice(0,40),
        url:safeNotionUrl(task&&task.url)
      }));
      notionTaskCache={tasks,total:Math.max(tasks.length,Math.floor(Number(j.total)||0)),databaseUrl:safeNotionUrl(j.databaseUrl)};
      notionTaskCacheAt=Date.now();notionTaskCacheSource=source;renderNotionTasks();
    }catch(e){
      if(notionTaskCache)renderNotionTasks(`更新失敗・${notionTaskTime(notionTaskCacheAt)}時点`,true);
      else renderNotionTaskSetup(e&&e.code==='upgrade'?'GASをNotionタスク対応版へ更新すると表示できます。':'Notionタスクを取得できませんでした。連携設定を確認してください。');
    }finally{
      if(timeoutId)clearTimeout(timeoutId);notionTaskLoading=null;setNotionTaskLoading(false);
    }
  })();
  return notionTaskLoading;
}
