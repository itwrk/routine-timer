function renderManage(){renderHabitManager();renderRewardManager();renderMoodManager();renderStepLibraryManager();renderMealTemplateManager();renderFoodItemManager();renderAllNotes();}
let rewardEditId=null,rewardAddOpen=false;
function rewardEditor(reward,isNew=false){
  const editor=document.createElement('div');editor.className='reward-editor';
  editor.innerHTML=`<div class="reward-editor-grid"><div class="field"><label>絵文字</label><input class="reward-edit-emoji" type="text" maxlength="8" value="${esc(reward.emoji||'🎁')}" aria-label="ごほうびの絵文字"></div><div class="field"><label>ごほうび名</label><input class="reward-edit-name" type="text" maxlength="60" value="${esc(reward.name||'')}" placeholder="例：好きな動画を15分" aria-label="ごほうび名"></div><div class="field"><label>必要pt</label><input class="reward-edit-cost" type="number" min="1" max="999999" step="1" value="${Math.max(1,Number(reward.cost)||10)}" aria-label="必要ポイント"></div></div><div class="field"><label>説明（任意）</label><textarea class="reward-edit-note" maxlength="300" rows="2" placeholder="例：交換したら遠慮なく楽しむ" aria-label="ごほうびの説明（任意）">${esc(reward.note||'')}</textarea></div><div class="reward-editor-actions"><button class="btn btn-c btn-sm reward-edit-save" type="button">💾 ${isNew?'追加':'保存'}</button><button class="btn btn-g btn-sm reward-edit-cancel" type="button">キャンセル</button></div>`;
  editor.querySelector('.reward-edit-save').onclick=()=>{
    const name=editor.querySelector('.reward-edit-name').value.trim();
    const cost=Math.floor(Number(editor.querySelector('.reward-edit-cost').value)||0);
    if(!name){toast('🎁 ごほうび名を入力してください');return;}
    if(cost<1||cost>999999){toast('⚠️ 必要ポイントは1〜999999で入力してください');return;}
    const now=Date.now(),values={name,emoji:editor.querySelector('.reward-edit-emoji').value.trim()||'🎁',cost,note:editor.querySelector('.reward-edit-note').value.trim(),updatedAt:now};
    if(isNew){D.rewards.push(normalizeReward(Object.assign({id:uid(),createdAt:now},values)));rewardAddOpen=false;toast('🎁 ごほうびを追加しました');}
    else{const current=D.rewards.find(item=>item.id===reward.id&&!item.deletedAt);if(!current){rewardEditId=null;renderRewardManager();toast('⚠️ 同期でごほうびが更新されました');return;}Object.assign(current,values);rewardEditId=null;toast('💾 ごほうびを保存しました');}
    save();renderRewardManager();
  };
  editor.querySelector('.reward-edit-cancel').onclick=()=>{if(isNew)rewardAddOpen=false;else rewardEditId=null;renderRewardManager();};
  return editor;
}
function renderRewardManager(){
  const list=document.getElementById('rewardManageList'),addArea=document.getElementById('rewardAddArea');
  if(!list||!addArea)return;list.innerHTML='';addArea.innerHTML='';
  const rewards=liveRewards();
  if(!rewards.length)list.innerHTML='<p class="muted">ごほうびはまだありません。自分が本当に楽しみなものを1つ追加してみよう。</p>';
  for(const reward of rewards){
    const row=document.createElement('div');row.className='reward-manage-row';
    row.innerHTML=`<span class="reward-icon">${esc(reward.emoji)}</span><div class="reward-manage-main"><div class="reward-manage-title"><span class="reward-manage-name">${esc(reward.name)}</span><span class="reward-manage-cost">${reward.cost} pt</span></div>${reward.note?`<div class="reward-manage-note">${esc(reward.note)}</div>`:''}</div><button class="reward-manage-action edit" type="button" aria-label="${esc(reward.name)}を編集">✏️ 編集</button><button class="reward-manage-action del" type="button" aria-label="${esc(reward.name)}を削除">✕</button>`;
    row.querySelector('.edit').onclick=()=>{rewardEditId=rewardEditId===reward.id?null:reward.id;rewardAddOpen=false;renderRewardManager();};
    row.querySelector('.del').onclick=e=>twoTap(e.currentTarget,'削除？',()=>{tombstoneLog(D.rewards,reward.id);if(rewardEditId===reward.id)rewardEditId=null;save();renderRewardManager();toast('🗑 ごほうびを削除しました（交換履歴は残ります）');});
    list.appendChild(row);
    if(rewardEditId===reward.id){const editor=rewardEditor(reward);list.appendChild(editor);requestAnimationFrame(()=>editor.querySelector('.reward-edit-name').focus());}
  }
  if(rewardAddOpen){const editor=rewardEditor({emoji:'🎁',name:'',cost:10,note:''},true);addArea.appendChild(editor);requestAnimationFrame(()=>editor.querySelector('.reward-edit-name').focus());}
  else{const add=document.createElement('button');add.type='button';add.className='btn btn-g btn-sm reward-add-open';add.textContent='＋ 自分のごほうびを追加';add.onclick=()=>{rewardAddOpen=true;rewardEditId=null;renderRewardManager();};addArea.appendChild(add);}
}
function redeemReward(id){
  const reward=liveRewards().find(r=>r.id===id);if(!reward)return;
  const balance=rewardPointsAvailable();
  if(balance<reward.cost){toast(`🎁 あと${reward.cost-balance}ptで交換できます`);renderRewardShop();return;}
  const now=Date.now();
  D.rewardRedemptions.unshift(normalizeRewardRedemption({id:uid(),rewardId:reward.id,rewardName:reward.name,rewardEmoji:reward.emoji,rewardNote:reward.note,cost:reward.cost,redeemedAt:now,updatedAt:now}));
  save();renderProg();jackpot('REWARD GET!!',`${reward.emoji} ${reward.name}`);toast('🎁 交換しました。遠慮なく楽しんでOK！');
}
function cancelRewardRedemption(id){
  const redemption=D.rewardRedemptions.find(r=>r.id===id&&!r.deletedAt);if(!redemption)return;
  tombstoneLog(D.rewardRedemptions,id);save();renderProg();toast(`↩️ ${redemption.cost}ptを戻しました`);
}
function rewardHistoryTime(stamp){const d=new Date(stamp);return`${d.getMonth()+1}/${d.getDate()} ${String(d.getHours()).padStart(2,'0')}:${String(d.getMinutes()).padStart(2,'0')}`;}
function renderRewardShop(){
  const balanceEl=document.getElementById('rewardBalance'),list=document.getElementById('rewardShopList'),history=document.getElementById('rewardHistory');
  if(!balanceEl||!list||!history)return;
  const balance=rewardPointsAvailable(),rewards=liveRewards();balanceEl.textContent=balance;list.innerHTML=balance<0?`<p class="muted">⚠️ 別端末で交換が重なったため、次の${Math.abs(balance)}ptで自動調整します。</p>`:'';history.innerHTML='';
  if(!rewards.length){
    list.insertAdjacentHTML('beforeend','<p class="muted">まずは「休憩で好きな動画」など、気軽なごほうびを設定してみよう。</p>');
  }else for(const reward of rewards){
    const short=balance<reward.cost,need=Math.max(0,reward.cost-balance),row=document.createElement('div');row.className='reward-shop-row';
    row.innerHTML=`<span class="reward-icon">${esc(reward.emoji)}</span><div class="reward-main"><div class="reward-name">${esc(reward.name)}</div>${reward.note?`<div class="reward-note">${esc(reward.note)}</div>`:''}</div><span class="reward-cost">${reward.cost} pt</span><button class="btn ${short?'btn-g':'btn-p'} reward-exchange" type="button" aria-label="${esc(reward.name)}を${reward.cost}ポイントで交換" ${short?'disabled':''}>${short?`あと${need}`:'交換'}</button>`;
    const btn=row.querySelector('.reward-exchange');if(!short)btn.onclick=()=>twoTap(btn,'もう一度で交換',()=>redeemReward(reward.id));list.appendChild(row);
  }
  const recent=liveLogs(D.rewardRedemptions).sort((a,b)=>(b.redeemedAt||0)-(a.redeemedAt||0)).slice(0,5);
  if(recent.length){history.innerHTML='<h3>最近の交換（押し間違いは取り消せます）</h3>';for(const redemption of recent){
    const row=document.createElement('div');row.className='reward-history-row';
    row.innerHTML=`<span>${esc(redemption.rewardEmoji)}</span><span class="reward-history-name">${esc(redemption.rewardName)} ・ ${redemption.cost}pt</span><time>${rewardHistoryTime(redemption.redeemedAt)}</time><button class="reward-history-undo" type="button" aria-label="${esc(redemption.rewardName)}の交換を取り消す">取消</button>`;
    row.querySelector('.reward-history-undo').onclick=e=>twoTap(e.currentTarget,'もう一度',()=>cancelRewardRedemption(redemption.id));history.appendChild(row);
  }}
}
function renderMoodManager(){
  const el=document.getElementById('moodManageList');
  if(!el)return;
  el.innerHTML='';
  if(!D.moods.length)el.innerHTML='<p class="muted">気分ボタンはまだありません。</p>';
  for(const mood of D.moods){
    const row=document.createElement('div');row.className='mood-manage-row';
    row.innerHTML=`<span class="mood-manage-icon">${esc(mood.emoji||'🙂')}</span><span class="mood-manage-name">${esc(mood.label||'気分')}</span><button class="mood-manage-del" type="button" title="削除">✕</button>`;
    row.querySelector('.mood-manage-del').onclick=e=>twoTap(e.currentTarget,'削除？',()=>{
      D.moods=D.moods.filter(m=>m.id!==mood.id);if(pendingMoodId===mood.id)pendingMoodId=null;
      save();renderMoodManager();renderMoodButtons();renderMoodIntensityPicker();toast('🗑 気分ボタンを削除しました（過去の記録は残ります）');
    });
    el.appendChild(row);
  }
}
function addMood(){
  const emojiInput=document.getElementById('moodEmojiInput'),labelInput=document.getElementById('moodLabelInput');
  const emoji=emojiInput.value.trim()||'🙂',label=labelInput.value.trim();
  if(!label){toast('🌡️ 気分の名前を入力してください');return;}
  if(D.moods.some(m=>m.emoji===emoji&&m.label===label)){toast('🌡️ その気分ボタンは登録済みです');return;}
  D.moods.push({id:uid(),emoji,label});emojiInput.value='🙂';labelInput.value='';
  save();renderMoodManager();renderMoodButtons();toast(`${emoji} ${label}を追加しました`);sfxDone();
}
let habitEditId=null;
function updateHabitScheduleFields(editor){
  const mode=editor.querySelector('.habit-mode').value;
  editor.querySelector('.habit-weekday-field').style.display=mode==='weekdays'?'block':'none';
  editor.querySelector('.habit-date-field').style.display=mode==='date'?'block':'none';
}
function updateHabitTimeFields(editor){
  const custom=editor.querySelector('.habit-time-preset').value==='custom';
  editor.querySelector('.habit-custom-time-fields').style.display=custom?'grid':'none';
}
function addHabitTimeRow(editor,value=''){
  const host=editor.querySelector('.habit-times-editor'),row=document.createElement('div');if(!host)return;
  row.className='habit-time-row';row.innerHTML=`<input type="time" class="habit-exact-time" value="${esc(value)}" aria-label="1日の実施時刻"><button class="btn btn-g btn-sm habit-time-remove" type="button" aria-label="この時刻を削除">✕</button>`;
  row.querySelector('.habit-time-remove').onclick=()=>row.remove();host.appendChild(row);
}
function saveHabitEditor(habit,editor){
  const name=editor.querySelector('.habit-edit-name').value.trim();
  if(!name){toast('✅ 項目名を入力してください');return;}
  const linkRaw=editor.querySelector('.habit-edit-link').value.trim();
  const link=safeHabitUrl(linkRaw);
  if(linkRaw&&!link){toast('⚠️ リンクは http:// または https:// のURLにしてください');return;}
  const scheduleMode=editor.querySelector('.habit-mode').value;
  const weekdays=[...editor.querySelectorAll('.habit-weekdays input:checked')].map(el=>Number(el.value));
  const showDate=editor.querySelector('.habit-edit-date').value;
  if(scheduleMode==='weekdays'&&!weekdays.length){toast('⚠️ 表示する曜日を1つ以上選んでください');return;}
  if(scheduleMode==='date'&&!showDate){toast('⚠️ 表示する日付を選んでください');return;}
  const timePreset=editor.querySelector('.habit-time-preset').value;
  const preset=habitPresetById(timePreset)||habitPresetById('all');
  const startTime=preset.id==='custom'?hourTime(editor.querySelector('.habit-start-time').value):preset.startTime;
  const endTime=preset.id==='custom'?hourTime(editor.querySelector('.habit-end-time').value):preset.endTime;
  const times=normalizeHabitTimes([...editor.querySelectorAll('.habit-exact-time')].map(input=>input.value));
  const current=D.habits.find(item=>item.id===habit.id);
  if(!current){habitEditId=null;renderHabitManager();toast('⚠️ 同期でチェック項目が更新されました');return;}
  Object.assign(current,{
    name,guide:editor.querySelector('.habit-edit-guide').value.trim(),link,scheduleMode,weekdays,showDate,timePreset,startTime,endTime,times
  });
  habitEditId=null;save();renderHabitManager();renderHabits();toast('💾 チェック項目を保存しました');
}
function renderHabitManager(){
  const list=document.getElementById('habitManageList');
  if(!list)return;
  list.innerHTML='';
  if(!D.habits.length)list.innerHTML='<p class="muted">チェック項目はまだありません。</p>';
  for(const habit of D.habits){
    const row=document.createElement('div');row.className='manage-habit-row';
    const windowLabel=(habit.times||[]).length?(habit.times||[]).join('・'):(habitWindowLabel(habit)||'終日');
    row.innerHTML=`<span>☑️</span><div class="manage-main"><div class="manage-primary"><div class="manage-name">${esc(habit.name)}</div><div class="manage-schedule"><span class="manage-condition day">📅 ${esc(habitDayLabel(habit))}</span><span class="manage-condition time">🕒 ${esc(windowLabel)}</span></div></div>${habit.guide||habit.link?`<div class="manage-extras">${habit.guide?'<span class="manage-condition">📖 メモあり</span>':''}${habit.link?'<span class="manage-condition">🔗 リンクあり</span>':''}</div>`:''}</div><button class="habit-edit-btn" type="button" aria-label="${esc(habit.name)}を編集">✏️ 編集</button><button class="habit-del" type="button" aria-label="${esc(habit.name)}を削除">✕</button>`;
    row.querySelector('.habit-edit-btn').onclick=()=>{habitEditId=habitEditId===habit.id?null:habit.id;renderHabitManager();};
    row.querySelector('.habit-del').onclick=e=>twoTap(e.currentTarget,'削除？',()=>{
      D.habits=D.habits.filter(h=>h.id!==habit.id);if(habitEditId===habit.id)habitEditId=null;save();renderHabitManager();renderHabits();toast('🗑 項目を削除しました（過去ログは残ります）');
    });
    list.appendChild(row);
    if(habitEditId===habit.id){
      const editor=document.createElement('div');editor.className='habit-editor';
      const days=WEEKDAY_LABELS.map((label,i)=>`<label><input type="checkbox" value="${i}" ${(habit.weekdays||[]).includes(i)?'checked':''}>${label}</label>`).join('');
      editor.innerHTML=`<div class="field"><label>項目名</label><input class="habit-edit-name" type="text" maxlength="60" value="${esc(habit.name)}" aria-label="チェック項目名"></div><div class="field"><label>📖 項目のメモ</label><textarea class="habit-edit-guide" maxlength="2000" rows="4" placeholder="項目の説明、覚えておきたいことなど" aria-label="項目のメモ">${esc(habit.guide)}</textarea></div><div class="field"><label>🔗 関連リンク</label><input class="habit-edit-link" type="url" maxlength="500" value="${esc(habit.link)}" placeholder="https://..." aria-label="関連リンク"></div><div class="field"><label>⏰ 1日の実施時刻（複数可）</label><div class="habit-times-editor"></div><button class="btn btn-g btn-sm habit-time-add" type="button">＋ 時刻を追加</button><p class="muted">薬など1日に複数回行う項目は、時刻ごとに別々にチェックできます。未設定なら従来どおり1日1回です。</p></div><div class="field"><label>ホームに表示する日</label><select class="habit-mode" aria-label="ホームに表示する日"><option value="daily" ${habit.scheduleMode==='daily'?'selected':''}>毎日</option><option value="weekdays" ${habit.scheduleMode==='weekdays'?'selected':''}>曜日指定</option><option value="date" ${habit.scheduleMode==='date'?'selected':''}>日付指定</option></select></div><div class="field habit-weekday-field"><label>表示する曜日</label><div class="habit-weekdays">${days}</div></div><div class="field habit-date-field"><label>表示する日付</label><input class="habit-edit-date" type="date" value="${esc(habit.showDate)}" aria-label="表示する日付"></div><div class="field"><label>ホームに表示する時間帯（実施時刻が未設定のとき）</label><select class="habit-time-preset" aria-label="ホームに表示する時間帯">${habitTimePresetOptions(habit.timePreset)}</select></div><div class="habit-editor-grid habit-custom-time-fields"><div class="field"><label>表示開始時（任意）</label><select class="habit-start-time" aria-label="表示開始時">${hourOptions(habit.startTime)}</select></div><div class="field"><label>表示終了時（任意）</label><select class="habit-end-time" aria-label="表示終了時">${hourOptions(habit.endTime)}</select></div></div><p class="muted">実施時刻を設定した項目は、その日の全時刻をホームに表示します。未設定なら、この表示時間帯を使います。</p><div class="habit-editor-actions"><button class="btn btn-c btn-sm habit-save" type="button">💾 保存</button><button class="btn btn-g btn-sm habit-cancel" type="button">キャンセル</button></div>`;
      list.appendChild(editor);updateHabitScheduleFields(editor);updateHabitTimeFields(editor);
      for(const value of habit.times||[])addHabitTimeRow(editor,value);
      editor.querySelector('.habit-time-add').onclick=()=>{addHabitTimeRow(editor);editor.querySelector('.habit-time-row:last-child input')?.focus();};
      editor.querySelector('.habit-mode').onchange=()=>updateHabitScheduleFields(editor);
      editor.querySelector('.habit-time-preset').onchange=()=>updateHabitTimeFields(editor);
      editor.querySelector('.habit-save').onclick=()=>saveHabitEditor(habit,editor);
      editor.querySelector('.habit-cancel').onclick=()=>{habitEditId=null;renderHabitManager();};
    }
  }
}
let libraryEditStepId=null;
function stepDurationLabel(sec){
  const value=Math.max(0,Number(sec)||0);
  return value>=60?`${Math.floor(value/60)}分${value%60?value%60+'秒':''}`:`${value}秒`;
}
function renderStepLibraryManager(){
  const list=document.getElementById('stepLibraryManageList');
  if(!list)return;
  list.innerHTML='';
  const entries=[];
  for(const routine of D.routines)for(const step of routine.steps)if((step.name||'').trim())entries.push({routine,step});
  if(!entries.length){list.innerHTML='<p class="muted">ルーチンに保存されたステップはまだありません。</p>';return;}
  for(const {routine,step} of entries){
    const texts=Array.isArray(step.texts)?step.texts:[];
    const checklist=Array.isArray(step.checklist)?step.checklist:[];
    const row=document.createElement('div');row.className='step-lib-row';
    row.innerHTML=`<span class="step-lib-emoji">${esc(step.emoji||'✅')}</span><div class="step-lib-main"><div class="step-lib-name">${esc(step.name)}</div><div class="step-lib-meta">${esc(routine.emoji||'📝')} ${esc(routine.name||'名前なしルーチン')} ・ ${stepDurationLabel(step.sec)} ・ 💬${texts.length} ・ ☑${checklist.length}${step.sharedId?' ・ 🔗共有':''}</div></div><button class="step-lib-edit" type="button">✏️ 編集</button>`;
    row.querySelector('.step-lib-edit').onclick=()=>{libraryEditStepId=libraryEditStepId===step.id?null:step.id;renderStepLibraryManager();};
    list.appendChild(row);
    if(libraryEditStepId!==step.id)continue;

    const draft={
      name:step.name||'',emoji:step.emoji||'✅',sec:Math.max(5,Number(step.sec)||60),memo:step.memo||'',
      texts:[...texts],checklist:checklist.map(c=>({t:typeof c==='string'?c:(c&&c.t)||''})).filter(c=>c.t)
    };
    const editor=document.createElement('div');editor.className='step-lib-editor';
    editor.innerHTML=`<div class="step-lib-editor-grid"><div class="field"><label>絵文字</label><input class="step-lib-emoji-input" type="text" maxlength="8" value="${esc(draft.emoji)}"></div><div class="field"><label>ステップ名</label><input class="step-lib-name-input" type="text" maxlength="80" value="${esc(draft.name)}"></div><div class="field step-lib-sec"><label>秒数</label><input class="step-lib-sec-input" type="number" min="5" max="86400" step="5" value="${draft.sec}"></div></div><div class="field"><label>メモ・リンク</label><textarea class="step-lib-memo-input" rows="2" maxlength="2000" placeholder="実行中に表示するメモ">${esc(draft.memo)}</textarea></div><div class="field"><label>💬 読み上げテキスト</label><div class="step-lib-items step-lib-text-items"></div><div class="step-lib-add"><input class="step-lib-text-input" type="text" maxlength="500" placeholder="読み上げテキストを追加"><button class="btn btn-c btn-sm step-lib-text-add" type="button">追加</button></div></div><div class="field"><label>☑ チェック項目</label><div class="step-lib-items step-lib-check-items"></div><div class="step-lib-add"><input class="step-lib-check-input" type="text" maxlength="200" placeholder="チェック項目を追加"><button class="btn btn-c btn-sm step-lib-check-add" type="button">追加</button></div></div><div class="habit-editor-actions"><button class="btn btn-c btn-sm step-lib-save" type="button">💾 保存</button><button class="btn btn-g btn-sm step-lib-cancel" type="button">キャンセル</button></div>`;
    list.appendChild(editor);

    const renderDraftItems=(containerSelector,items,textOf)=>{
      const container=editor.querySelector(containerSelector);container.innerHTML='';
      if(!items.length)container.innerHTML='<span class="muted">まだありません。</span>';
      items.forEach((item,index)=>{
        const itemRow=document.createElement('div');itemRow.className='step-lib-item';
        itemRow.innerHTML=`<span>${esc(textOf(item))}</span><button type="button" aria-label="削除">✕</button>`;
        itemRow.querySelector('button').onclick=()=>{items.splice(index,1);renderDraftItems(containerSelector,items,textOf);};
        container.appendChild(itemRow);
      });
    };
    const renderTexts=()=>renderDraftItems('.step-lib-text-items',draft.texts,t=>t);
    const renderChecks=()=>renderDraftItems('.step-lib-check-items',draft.checklist,c=>c.t);
    renderTexts();renderChecks();

    const addDraftText=()=>{
      const input=editor.querySelector('.step-lib-text-input'),value=input.value.trim();if(!value)return;
      draft.texts.push(value);input.value='';renderTexts();input.focus();
    };
    const addDraftCheck=()=>{
      const input=editor.querySelector('.step-lib-check-input'),value=input.value.trim();if(!value)return;
      draft.checklist.push({t:value});input.value='';renderChecks();input.focus();
    };
    editor.querySelector('.step-lib-text-add').onclick=addDraftText;
    editor.querySelector('.step-lib-check-add').onclick=addDraftCheck;
    editor.querySelector('.step-lib-text-input').onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();addDraftText();}};
    editor.querySelector('.step-lib-check-input').onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();addDraftCheck();}};
    editor.querySelector('.step-lib-cancel').onclick=()=>{libraryEditStepId=null;renderStepLibraryManager();};
    editor.querySelector('.step-lib-save').onclick=()=>{
      const name=editor.querySelector('.step-lib-name-input').value.trim();
      const sec=Math.round(Number(editor.querySelector('.step-lib-sec-input').value));
      if(!name){toast('✅ ステップ名を入力してください');return;}
      if(!Number.isFinite(sec)||sec<5){toast('⚠️ 秒数は5秒以上で入力してください');return;}
      Object.assign(step,{name,emoji:editor.querySelector('.step-lib-emoji-input').value.trim()||'✅',sec,memo:editor.querySelector('.step-lib-memo-input').value.trim(),texts:[...draft.texts],checklist:draft.checklist.map(c=>({t:c.t}))});
      syncShared(step);libraryEditStepId=null;save();renderStepLibraryManager();toast('💾 ステップを保存しました');
    };
  }
}
function renderAllNotes(){
  const feed=document.getElementById('allMemoFeed');
  if(!feed)return;
  feed.innerHTML='';
  const notes=liveLogs(D.personalNotes).sort((a,b)=>(b.createdAt||0)-(a.createdAt||0));
  if(!notes.length){feed.innerHTML='<p class="muted">まだメモがありません。</p>';return;}
  for(const note of notes){
    const dt=new Date(note.createdAt||Date.now());
    const stamp=`${dt.getFullYear()}/${dt.getMonth()+1}/${dt.getDate()} ${String(dt.getHours()).padStart(2,'0')}:${String(dt.getMinutes()).padStart(2,'0')}`;
    const row=document.createElement('article');row.className='tweet-row';
    const context=noteContextLabel(note);
    row.innerHTML=`<div class="tweet-avatar">${context?'▶️':'✍️'}</div><div class="tweet-main"><div class="tweet-head"><b>${context?'実行メモ':'ひとことメモ'}</b><span>@memo</span><span>·</span><time>${stamp}</time><button class="tweet-del">✕</button></div>${context?`<div class="tweet-context">${esc(context)}</div>`:''}<div class="tweet-text">${esc(note.text)}</div></div>`;
    row.querySelector('button').onclick=e=>twoTap(e.currentTarget,'削除？',()=>{
      tombstoneLog(D.personalNotes,note.id);save();renderAllNotes();renderPersonalNotes();renderActivityTimeline();toast('🗑 メモを削除しました');
    });
    feed.appendChild(row);
  }
}
function addHitokoto(){
  const v=document.getElementById('hitokotoInput').value.trim();
  if(!v)return;
  D.hitokoto.push(v);document.getElementById('hitokotoInput').value='';save();renderHome();toast('💬 追加しました');
}
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
