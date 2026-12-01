/* ============ Notion tasks, reference records and comment export ============ */
let notionWorkspace={tasks:[],schema:null,nextCursor:null,loaded:false,signature:'',busy:false,message:'',editId:null,draft:null};
let notionAiContext=null,notionAiLoading=null,notionBridgeCapability=null,notionCommentSaving=null;
function notionBridgeConfig(){return{url:(D.settings.notionBridgeUrl||D.settings.syncUrl||'').trim(),key:(D.settings.notionBridgeKey||D.settings.syncKey||'').trim()};}
function notionBridgeSignature(){const c=notionBridgeConfig();return stableHash(c.url+'\n'+c.key);}
function openNotionBridgeSettings(){showScreen('scr-set');document.getElementById('setNotionBridgeUrl').focus();}
function saveNotionBridgeSettings(){
  const inputUrl=document.getElementById('setNotionBridgeUrl').value.trim();
  try{if(inputUrl)rvtGasURL(inputUrl);}catch(error){toast(error.message);return;}
  const previous=notionBridgeSignature();
  D.settings.notionBridgeUrl=document.getElementById('setNotionBridgeUrl').value.trim();
  D.settings.notionBridgeKey=document.getElementById('setNotionBridgeKey').value.trim();
  if(previous!==notionBridgeSignature()){notionBridgeCapability=null;notionAiContext=null;notionWorkspace={tasks:[],schema:null,nextCursor:null,loaded:false,signature:'',busy:false,message:'',editId:null,draft:null};}
  save();renderNotionWorkspace();renderAiComment();
}
async function notionBridgeFetch(action,data={},statusOnly=false){
  const config=notionBridgeConfig();
  if(!config.url||!config.key)throw new Error('Notion連携のGAS URLと合言葉を設定してください。');
  const url=new URL(rvtGasURL(config.url));
  const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),90000);
  try{
    let options={signal:controller.signal};
    if(statusOnly){url.searchParams.set('action','rvtNotionStatus');url.searchParams.set('key',config.key);}
    else options=Object.assign(options,{method:'POST',headers:{'Content-Type':'text/plain'},body:JSON.stringify(Object.assign({},data,{action,key:config.key}))});
    const response=await fetch(url.toString(),options);if(!response.ok)throw new Error('Notion連携サーバーに接続できませんでした。');
    let result;try{result=await response.json();}catch(_){throw new Error('GASの応答を読み取れませんでした。ウェブアプリのURLと公開設定を確認してください。');}
    if(!result.ok)throw new Error(result.message||'Notion連携に失敗しました。設定を確認してください。');
    if(statusOnly&&result.bridgeVersion!==1)throw new Error('GASをNotionタスク編集・記録連携対応版へ更新してください。');
    return result;
  }catch(error){if(error.name==='AbortError')throw new Error('Notion連携がタイムアウトしました。保存操作の場合は、Notion側の結果を確認してから再試行してください。');throw error;}
  finally{clearTimeout(timeout);}
}
async function notionBridge(action,data={}){
  const signature=notionBridgeSignature();
  const result=await notionBridgeFetch('',{},true);notionBridgeCapability={signature,result};
  if(signature!==notionBridgeSignature())throw new Error('連携設定が変更されました。もう一度操作してください。');
  return notionBridgeFetch(action,data);
}
async function checkNotionBridge(){
  saveNotionBridgeSettings();const status=document.getElementById('notionBridgeStatus');status.textContent='接続を確認しています…';
  try{const signature=notionBridgeSignature(),result=await notionBridgeFetch('',{},true);notionBridgeCapability={signature,result};status.textContent=`✅ GAS接続成功 ／ タスクDB:${result.tasks?'設定済み':'未設定'}・AI材料:${result.records?'設定済み':'未設定'}・保存先:${result.comments?'設定済み':'未設定'}`;}
  catch(error){status.textContent='⚠️ '+aiErrorMessage(error);}
}
function notionTaskDateParts(task){
  const start=task.due&&task.due.start;if(!start)return{date:'',time:''};
  if(/^\d{4}-\d{2}-\d{2}$/.test(start))return{date:start,time:''};
  const date=new Date(start);if(!Number.isFinite(date.getTime()))return{date:'',time:''};
  return{date:localDateKey(date),time:`${String(date.getHours()).padStart(2,'0')}:${String(date.getMinutes()).padStart(2,'0')}`};
}
function notionTaskChanges(task,draft){
  const changes={};for(const key of ['title','status','priority','memo'])if(draft[key]!==task[key])changes[key]=draft[key];
  const original=notionTaskDateParts(task);
  if(draft.date!==original.date||draft.time!==original.time){
    if(task.due&&(task.due.end||task.due.time_zone))throw new Error('期間・タイムゾーン付きの期限はNotionで編集してください。');
    if(!draft.date)changes.due=null;
    else if(draft.time){const stamp=new Date(`${draft.date}T${draft.time}`);if(!Number.isFinite(stamp.getTime()))throw new Error('期限を確認してください。');changes.due=stamp.toISOString();}
    else changes.due=draft.date;
  }
  return changes;
}
function renderNotionWorkspace(){
  const host=document.getElementById('notionWorkspaceTasks');if(!host)return;
  if(notionWorkspace.signature&&notionWorkspace.signature!==notionBridgeSignature()){notionWorkspace.tasks=[];notionWorkspace.loaded=false;notionWorkspace.schema=null;notionWorkspace.editId=null;notionWorkspace.draft=null;notionWorkspace.nextCursor=null;notionWorkspace.signature='';}
  const state=notionWorkspace,filter=document.getElementById('notionWorkspaceFilter'),selected=filter.value;
  filter.innerHTML='<option value="">全ステータス</option>'+(state.schema&&state.schema.status?state.schema.status.options:[]).map(option=>`<option value="${esc(option.name)}">${esc(option.name)}</option>`).join('');filter.value=selected;
  for(const control of document.querySelectorAll('#notionWorkspaceCard>.notion-workspace-tools input,#notionWorkspaceCard>.notion-workspace-tools select,#notionWorkspaceCard>.notion-workspace-tools button'))control.disabled=state.busy||!!state.editId;
  document.getElementById('notionWorkspaceStatus').textContent=state.busy?'Notionと通信しています…':state.message||(state.loaded?`${state.tasks.length}件読み込み済み`:'「読み込み」でNotionのタスクを取得します。');
  const more=document.getElementById('notionWorkspaceMore');more.hidden=!state.nextCursor;more.disabled=state.busy||!!state.editId;
  host.innerHTML='';
  for(const task of state.tasks){
    const row=document.createElement('article');row.className='notion-workspace-row';
    row.innerHTML=`<div class="notion-workspace-line"><strong title="${esc(task.title)}">${esc(task.title||'無題')}</strong><button class="btn btn-g btn-sm notion-workspace-edit" type="button">編集</button></div><div class="ai-comment-meta">${esc([task.status,task.priority,task.due&&task.due.start].filter(Boolean).join(' ／ '))}</div>`;
    const url=safeNotionUrl(task.url);if(url){const link=document.createElement('a');link.href=url;link.target='_blank';link.rel='noopener noreferrer';link.className='ai-comment-meta';link.textContent='Notionで開く ↗';row.appendChild(link);}
    row.querySelector('.notion-workspace-edit').disabled=state.busy;
    row.querySelector('.notion-workspace-edit').onclick=()=>{if(state.editId&&state.editId!==task.id){toast('編集中のタスクを保存またはキャンセルしてください');return;}state.editId=task.id;state.draft=Object.assign({},task,notionTaskDateParts(task));renderNotionWorkspace();};
    if(state.editId===task.id){
      const draft=state.draft,schema=state.schema,editor=document.createElement('div');editor.className='notion-task-editor';
      const options=(field,value)=>'<option value="">未設定</option>'+(value&&!field.options.some(x=>x.name===value)?`<option value="${esc(value)}" selected>${esc(value)}</option>`:'')+field.options.map(x=>`<option value="${esc(x.name)}" ${value===x.name?'selected':''}>${esc(x.name)}</option>`).join('');
      const complex=!!(task.due&&(task.due.end||task.due.time_zone));
      editor.innerHTML=`<label>タスク名<input class="notion-edit-title" type="text" maxlength="240" value="${esc(draft.title)}"></label>${schema.status?`<label>ステータス<select class="notion-edit-status">${options(schema.status,draft.status)}</select></label>`:''}${schema.priority?`<label>優先度<select class="notion-edit-priority">${options(schema.priority,draft.priority)}</select></label>`:''}${schema.due?`<label>期限</label><div class="notion-task-date"><input class="notion-edit-date" type="date" aria-label="期限の日付" value="${esc(draft.date)}" ${complex?'disabled':''}><input class="notion-edit-time" type="time" aria-label="期限の時刻（任意）" value="${esc(draft.time)}" ${complex?'disabled':''}></div>${complex?'<p class="muted">期間・タイムゾーン付きの期限はNotionで編集できます。</p>':''}`:''}${schema.memo?`<label>メモ（${esc(schema.memo.name)}）<textarea class="notion-edit-memo" maxlength="4000">${esc(draft.memo)}</textarea></label>`:''}<div class="ai-comment-actions"><button class="btn btn-c btn-sm notion-edit-save" type="button">Notionに保存</button><button class="btn btn-g btn-sm notion-edit-cancel" type="button">キャンセル</button></div>`;
      for(const key of ['title','status','priority','date','time','memo']){const input=editor.querySelector('.notion-edit-'+key);if(input){input.disabled=input.disabled||state.busy;input.oninput=input.onchange=()=>{draft[key]=input.value;};}}
      editor.querySelector('.notion-edit-save').disabled=state.busy;editor.querySelector('.notion-edit-cancel').disabled=state.busy;
      editor.querySelector('.notion-edit-save').onclick=()=>saveNotionWorkspaceTask(task.id,editor);
      editor.querySelector('.notion-edit-cancel').onclick=()=>{state.editId=null;state.draft=null;renderNotionWorkspace();};row.appendChild(editor);
    }
    host.appendChild(row);
  }
}
async function loadNotionWorkspace(more=false){
  const state=notionWorkspace;if(state.busy)return;if(state.editId){toast('編集中のタスクを保存またはキャンセルしてください');return;}
  const signature=notionBridgeSignature(),query=document.getElementById('notionWorkspaceSearch').value.trim(),status=document.getElementById('notionWorkspaceFilter').value;
  if(more&&(state.query!==query||state.filter!==status))more=false;
  state.busy=true;state.message='';renderNotionWorkspace();
  try{
    const result=await notionBridge('rvtNotionTasks',{query,status,cursor:more?state.nextCursor:null});
    if(signature!==notionBridgeSignature())throw new Error('連携設定が変更されました。再読み込みしてください。');
    if(!Array.isArray(result.tasks)||!result.schema||!result.schema.title)throw new Error('Notion連携サーバーの応答を確認してください。');
    const byId=new Map((more?state.tasks:[]).map(t=>[t.id,t]));for(const task of result.tasks)byId.set(task.id,Object.assign({title:'',status:'',priority:'',memo:'',due:null},task));
    state.tasks=[...byId.values()];state.schema=result.schema;state.nextCursor=result.nextCursor||null;state.loaded=true;state.signature=signature;state.query=query;state.filter=status;
  }catch(error){state.message='⚠️ '+aiErrorMessage(error);}
  finally{state.busy=false;renderNotionWorkspace();}
}
async function saveNotionWorkspaceTask(id,editor){
  const state=notionWorkspace;if(state.busy)return;const task=state.tasks.find(t=>t.id===id);if(!task)return;
  for(const key of ['title','status','priority','date','time','memo']){const input=editor.querySelector('.notion-edit-'+key);if(input&&!input.disabled)state.draft[key]=input.value;}
  try{
    const changes=notionTaskChanges(task,state.draft);if(!Object.keys(changes).length){state.editId=null;state.draft=null;renderNotionWorkspace();return;}
    if('title'in changes&&!changes.title.trim())throw new Error('タスク名を入力してください。');
    state.busy=true;renderNotionWorkspace();
    const result=await notionBridge('rvtNotionUpdateTask',{pageId:id,lastEditedAt:task.lastEditedAt,changes});
    if(!result.task||result.task.id!==id)throw new Error('保存結果を確認できませんでした。Notion側を確認してください。');
    state.tasks=state.tasks.map(t=>t.id===id?result.task:t);state.editId=null;state.draft=null;state.message='✅ Notionの更新を確認しました。';
  }catch(error){state.message='⚠️ '+aiErrorMessage(error);toast(state.message);}
  finally{state.busy=false;renderNotionWorkspace();}
}
async function loadNotionAiRecords(force=false){
  const signature=notionBridgeSignature(),days=D.settings.aiCommentDays;
  if(!force&&notionAiContext&&notionAiContext.signature===signature&&notionAiContext.days===days&&Date.now()-notionAiContext.loadedAt<300000)return notionAiContext;
  if(notionAiLoading)return notionAiLoading;
  notionAiLoading=(async()=>{
    try{
      const result=await notionBridge('rvtNotionRecords',{since:days?new Date(Date.now()-days*86400000).toISOString():null});
      if(signature!==notionBridgeSignature()||days!==D.settings.aiCommentDays)throw new Error('連携設定または対象期間が変更されました。もう一度読み込んでください。');
      if(!Array.isArray(result.records))throw new Error('Notion記録の応答を確認してください。');
      notionAiContext={signature,days,loadedAt:Date.now(),records:result.records.slice(0,10).filter(r=>Number.isFinite(Date.parse(r.updatedAt))).map(r=>({title:String(r.title||'無題'),text:String(r.text||'').slice(0,8000),updatedAt:r.updatedAt,url:safeNotionUrl(r.url),truncated:!!r.truncated})),truncated:!!result.truncated||result.records.some(r=>r.truncated)};
      return notionAiContext;
    }catch(error){aiCommentMessage='⚠️ '+aiErrorMessage(error);throw error;}
    finally{notionAiLoading=null;renderAiComment();}
  })();renderAiComment();return notionAiLoading;
}
async function saveAiCommentToNotion(id){
  if(notionCommentSaving)return;const comment=liveLogs(D.aiComments).find(c=>c.id===id);if(!comment||safeNotionUrl(comment.notionPageUrl))return;
  notionCommentSaving=id;aiCommentMessage='Notionへコメントを保存しています…';renderAiComment();
  try{
    const result=await notionBridge('rvtNotionSaveComment',{commentId:comment.id,text:comment.text,sourceSummary:comment.sourceSummary,generatedAt:new Date(comment.createdAt).toLocaleString('ja-JP')});
    const url=safeNotionUrl(result.pageUrl);if(!url)throw new Error('Notionの保存先を確認できませんでした。');
    const current=D.aiComments.find(c=>c.id===id);if(current){current.notionPageUrl=url;current.updatedAt=Date.now();save();}aiCommentMessage='✅ Notionにコメントを保存しました。';
  }catch(error){aiCommentMessage='⚠️ '+aiErrorMessage(error);}
  finally{notionCommentSaving=null;renderAiComment();}
}
