/* ============ SIMPLE NOTES ============ */
let simpleNoteEditingId=null;
function simpleNoteDateLabel(stamp){
  const d=new Date(Number(stamp)||Date.now()),now=new Date(),time=`${String(d.getHours()).padStart(2,'0')}:${String(d.getMinutes()).padStart(2,'0')}`;
  if(localDateKey(d)===localDateKey(now))return`今日 ${time}`;
  if(d.getFullYear()===now.getFullYear())return`${d.getMonth()+1}/${d.getDate()} ${time}`;
  return`${d.getFullYear()}/${d.getMonth()+1}/${d.getDate()} ${time}`;
}
function newSimpleNote(){simpleNoteEditingId='__new__';renderSimpleNotes();requestAnimationFrame(()=>document.getElementById('simpleNoteTitle')?.focus());}
function editSimpleNote(id){if(!liveLogs(D.simpleNotes).some(note=>note.id===id))return;simpleNoteEditingId=id;renderSimpleNotes();requestAnimationFrame(()=>document.getElementById('simpleNoteBody')?.focus());}
function commitSimpleNoteDraft(silent=false){
  if(!simpleNoteEditingId)return false;
  const titleInput=document.getElementById('simpleNoteTitle'),bodyInput=document.getElementById('simpleNoteBody');if(!titleInput||!bodyInput)return false;
  const title=titleInput.value.trim().slice(0,120),body=bodyInput.value.slice(0,50000),now=Date.now();let changed=false;
  if(simpleNoteEditingId==='__new__'){
    if(!title&&!body.trim())return false;
    const note=normalizeSimpleNote({id:uid(),title,body,createdAt:now,updatedAt:now});D.simpleNotes.unshift(note);simpleNoteEditingId=note.id;changed=true;
  }else{
    const note=D.simpleNotes.find(item=>item.id===simpleNoteEditingId&&!item.deletedAt);if(!note)return false;
    if(note.title!==title||note.body!==body){note.title=title;note.body=body;note.updatedAt=now;changed=true;}
  }
  if(changed){save();if(!silent)toast('💾 メモを保存しました');}
  return changed;
}
function finishSimpleNoteEdit(){commitSimpleNoteDraft(false);simpleNoteEditingId=null;renderSimpleNotes();}
function deleteSimpleNote(id){
  const note=D.simpleNotes.find(item=>item.id===id&&!item.deletedAt);if(!note)return;
  tombstoneLog(D.simpleNotes,id);if(simpleNoteEditingId===id)simpleNoteEditingId=null;save();renderSimpleNotes();toast('🗑 メモを削除しました');
}
function renderSimpleNotes(){
  const content=document.getElementById('simpleNotesContent'),count=document.getElementById('simpleNotesCount'),newBtn=document.getElementById('simpleNoteNewButton');if(!content||!count||!newBtn)return;
  const notes=liveLogs(D.simpleNotes).sort((a,b)=>(b.updatedAt||0)-(a.updatedAt||0));count.textContent=`${notes.length}件`;content.innerHTML='';newBtn.hidden=!!simpleNoteEditingId;
  if(simpleNoteEditingId){
    const existing=simpleNoteEditingId==='__new__'?null:notes.find(note=>note.id===simpleNoteEditingId);
    if(simpleNoteEditingId!=='__new__'&&!existing){simpleNoteEditingId=null;renderSimpleNotes();return;}
    const note=existing||{title:'',body:'',createdAt:Date.now(),updatedAt:Date.now()},editor=document.createElement('section');editor.className='card simple-note-editor';
    editor.innerHTML=`<div class="simple-note-editor-head"><button class="text-link simple-note-back" type="button">← メモ</button><span class="simple-note-editor-time">${existing?`編集 ${esc(simpleNoteDateLabel(note.updatedAt))}`:'新しいメモ'}</span><button class="btn btn-p btn-sm simple-note-done" type="button">完了</button></div><input class="simple-note-editor-title" id="simpleNoteTitle" type="text" maxlength="120" value="${esc(note.title)}" placeholder="タイトル" aria-label="メモのタイトル"><textarea class="simple-note-editor-body" id="simpleNoteBody" maxlength="50000" placeholder="メモを入力…" aria-label="メモの内容">${esc(note.body)}</textarea>${existing?'<div class="simple-note-editor-actions"><button class="btn btn-g btn-sm simple-note-delete" type="button">🗑 削除</button></div>':''}`;
    editor.querySelector('.simple-note-back').onclick=finishSimpleNoteEdit;editor.querySelector('.simple-note-done').onclick=finishSimpleNoteEdit;
    const del=editor.querySelector('.simple-note-delete');if(del)del.onclick=e=>twoTap(e.currentTarget,'もう一度で削除',()=>deleteSimpleNote(note.id));
    content.appendChild(editor);return;
  }
  if(!notes.length){content.innerHTML='<div class="simple-notes-empty"><strong>メモはまだありません</strong><span class="muted">タイトルと内容を自由に残せます。</span></div>';return;}
  const list=document.createElement('div');list.className='simple-notes-table-wrap';
  list.innerHTML='<table class="simple-notes-table" aria-label="保存したメモ"><colgroup><col class="note-title-col"><col><col class="note-date-col"><col class="note-action-col"></colgroup><thead><tr><th scope="col">タイトル</th><th scope="col">内容</th><th scope="col">更新日時</th><th scope="col" aria-label="操作"></th></tr></thead><tbody></tbody></table>';
  const rows=list.querySelector('tbody');
  for(const note of notes){
    const row=document.createElement('tr');
    const title=note.title.trim()||((note.body||'').trim().split(/\n/)[0]||'タイトルなし'),preview=(note.body||'').trim()||'本文なし';
    row.innerHTML=`<td><button class="simple-note-open" type="button" aria-label="${esc(title)}を開く">${esc(title)}</button></td><td><span class="simple-note-preview">${esc(preview)}</span></td><td><time class="simple-note-meta" datetime="${new Date(note.updatedAt).toISOString()}">${esc(simpleNoteDateLabel(note.updatedAt))}</time></td><td><button class="simple-note-del" type="button" aria-label="${esc(title)}を削除">✕</button></td>`;
    row.querySelector('.simple-note-open').onclick=()=>editSimpleNote(note.id);row.querySelector('.simple-note-del').onclick=e=>twoTap(e.currentTarget,'削除？',()=>deleteSimpleNote(note.id));rows.appendChild(row);
  }
  content.appendChild(list);
}
