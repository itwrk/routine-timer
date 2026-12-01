/* ============ UI helpers ============ */
function toast(msg){
  const t=document.createElement('div');t.className='toast';t.setAttribute('role','status');t.setAttribute('aria-live','polite');t.textContent=msg;
  document.body.appendChild(t);setTimeout(()=>t.remove(),2600);
}
function hasVisibleDataEditor(){
  const focused=document.activeElement,focusedInput=focused&&focused.matches('input,textarea,select,[contenteditable="true"]')&&focused.offsetParent!==null;
  return !!focusedInput||[...document.querySelectorAll('.habit-memo-editor,.habit-editor,.reward-editor,.activity-page-editor,.simple-note-editor,.life-log-editor')].some(editor=>editor.offsetParent!==null);
}
function renderActiveDataScreen(){
  if(hasVisibleDataEditor())return;
  const active=document.querySelector('.screen.active');if(!active)return;
  if(active.id==='scr-home'){if(!run)renderHome();}
  else if(active.id==='scr-lifelog')renderLifeLog();
  else if(active.id==='scr-activity-page')renderActivityPage();
  else if(active.id==='scr-meal')renderMeal();
  else if(active.id==='scr-prog')renderProg();
  else if(active.id==='scr-life')renderLifePlan();
  else if(active.id==='scr-notes')renderSimpleNotes();
  else if(active.id==='scr-memory')memoryEnter();
  else if(active.id==='scr-set'){renderManage();renderSet();}
}
function tab(btn){
  showScreen(btn.dataset.scr);
}
function showScreen(id){
  const current=document.querySelector('.screen.active');let savedActivityDraft=false;
  if(id!=='scr-memory'&&current&&current.id==='scr-memory'){
    if(memoryState.note)memorySave();
    if(memoryState.readMode)memoryToggleMode();
  }
  if(id!=='scr-notes'&&current&&current.id==='scr-notes'&&simpleNoteEditingId){commitSimpleNoteDraft(true);simpleNoteEditingId=null;}
  if(id!=='scr-activity-page'&&current&&current.id==='scr-activity-page'&&activityPageEditing){
    if(activityPageById(selectedActivityPageId)){if(!commitActivityPageEditor())return false;savedActivityDraft=true;}
    activityPageEditing=false;
  }
  closeMemoComposer(false);
  document.body.classList.toggle('memory-active',id==='scr-memory');
  document.querySelectorAll('.screen').forEach(s=>s.classList.remove('active'));
  document.getElementById(id).classList.add('active');
  const nav=document.querySelector(`.tabbar button[data-scr="${id}"]`);
  if(nav){document.querySelectorAll('.tabbar button').forEach(b=>b.classList.remove('on'));nav.classList.add('on');}
  if(id==='scr-home')renderHome();
  if(id==='scr-lifelog')renderLifeLog();
  if(id==='scr-activity-page')renderActivityPage();
  if(id==='scr-meal')renderMeal();
  if(id==='scr-prog')renderProg();
  if(id==='scr-life')renderLifePlan();
  if(id==='scr-notes')renderSimpleNotes();
  if(id==='scr-memory')memoryEnter();
  if(id==='scr-set'){renderManage();renderSet();}
  if(savedActivityDraft)toast('💾 編集内容を保存しました');
  return true;
}
