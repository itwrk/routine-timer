/* ============ EDIT ============ */
let editId=null,stepEditId=null;
function newRoutine(){
  const r={id:uid(),name:'',emoji:'✨',steps:[]};
  D.routines.push(r);openEdit(r.id);
}
function openEdit(id){
  editId=id;const r=D.routines.find(x=>x.id===id);
  stepEditId=null;
  document.getElementById('eName').value=r.name;
  document.getElementById('eEmoji').value=r.emoji;
  renderSteps();
  showScreen('scr-edit');
}
function renderSteps(){
  const r=D.routines.find(x=>x.id===editId);
  const el=document.getElementById('stepList');el.innerHTML='';
  r.steps.forEach((s,i)=>{
    s.texts=Array.isArray(s.texts)?s.texts:[];s.checklist=Array.isArray(s.checklist)?s.checklist:[];
    const open=stepEditId===s.id;
    const d=document.createElement('div');d.className='steprow'+(open?' open':'');d.dataset.id=s.id;
    const secLabel=v=>v>=60?`${Math.floor(v/60)}分${v%60?v%60+'秒':''}`:`${v}秒`;
    d.innerHTML=`<div class="step-summary"><span class="draghandle" title="ドラッグで並べ替え">≡</span><span class="step-summary-emoji">${esc(s.emoji||'✅')}</span><div class="step-summary-main"><div class="step-summary-name">${esc(s.name||'名前なしステップ')}</div><div class="step-summary-meta">${esc(secLabel(s.sec))} ・ 💬${s.texts.length} ・ ☑${s.checklist.length}${s.memo?' ・ 📎メモ':''}</div></div>${s.sharedId?'<button class="sharebadge" title="共有ステップ（タップで解除）">🔗</button>':''}<button class="step-edit-btn" type="button">${open?'閉じる':'✏️ 編集'}</button></div>`;
    const updateSummary=()=>{d.querySelector('.step-summary-emoji').textContent=s.emoji||'✅';d.querySelector('.step-summary-name').textContent=s.name||'名前なしステップ';d.querySelector('.step-summary-meta').textContent=`${secLabel(s.sec)} ・ 💬${s.texts.length} ・ ☑${s.checklist.length}${s.memo?' ・ 📎メモ':''}`;};
    d.querySelector('.step-edit-btn').onclick=()=>{stepEditId=open?null:s.id;renderSteps();};
    const sb=d.querySelector('.sharebadge');
    if(sb)sb.onclick=e=>twoTap(e.currentTarget,'解除？',()=>{delete s.sharedId;save();renderSteps();toast('🔗 共有を解除しました（独立ステップに）');});
    if(open){
      const body=document.createElement('div');body.className='step-editor-body';
      body.innerHTML=`<div class="rowtop"><input class="semoji" type="text" value="${esc(s.emoji||'✅')}" placeholder="🪥"><input class="sname" type="text" value="${esc(s.name)}" placeholder="ステップ名"></div>
      <div class="secbtns">
        <button data-d="-60">−1分</button><button data-d="-30">−30</button><button data-d="-10">−10</button>
        <span class="secshow">${esc(secLabel(s.sec))}</span>
        <button data-d="10">＋10</button><button data-d="30">＋30</button><button data-d="60">＋1分</button>
      </div>
      <div class="field"><label>📎 実行中に表示するメモ・リンク</label><textarea class="smemo" rows="2" placeholder="手順、注意点、参考リンクなど">${esc(s.memo||'')}</textarea></div>
      <div class="field"><label>💬 読み上げテキスト</label><div class="chips"></div></div>
      <div class="smalltools">
        <button class="btn btn-c btn-sm addtxt">＋ 読み上げ追加</button>
        <button class="btn btn-sm aibtn ait">🤖 AI生成</button>
        <button class="btn btn-g btn-sm ckbtn">☑ リスト</button>
        <button class="btn btn-g btn-sm del">🗑 削除</button>
      </div>
      <div class="ckwrap" style="display:none;margin-top:6px"></div>
      <div class="txtform" style="display:none;margin-top:6px;gap:6px">
        <input type="text" class="txtin" placeholder="読み上げテキスト（コツ・励ましなど）">
        <button class="btn btn-c btn-sm txtok">追加</button>
      </div>`;
      d.appendChild(body);
      body.querySelector('.semoji').onchange=e=>{s.emoji=e.target.value;syncShared(s);save();updateSummary();};
      body.querySelector('.sname').onchange=e=>{s.name=e.target.value;syncShared(s);save();updateSummary();};
      body.querySelector('.smemo').onchange=e=>{s.memo=e.target.value;syncShared(s);save();updateSummary();};
      body.querySelectorAll('.secbtns button').forEach(b=>{
        b.onclick=()=>{s.sec=Math.max(5,s.sec+(+b.dataset.d));syncShared(s);save();body.querySelector('.secshow').textContent=secLabel(s.sec);updateSummary();beep(988,.04,'sine',.06);};
      });
      body.querySelector('.del').onclick=e=>twoTap(e.currentTarget,'🗑 ほんとに削除？',()=>{r.steps.splice(i,1);stepEditId=null;save();renderSteps();});
      const tf=body.querySelector('.txtform'),ti=body.querySelector('.txtin');
      body.querySelector('.addtxt').onclick=()=>{tf.style.display=tf.style.display==='none'?'flex':'none';if(tf.style.display==='flex')ti.focus();};
      const commitTxt=()=>{const v=ti.value.trim();if(!v)return;s.texts.push(v);syncShared(s);save();renderSteps();};
      body.querySelector('.txtok').onclick=commitTxt;
      ti.onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing&&e.keyCode!==229)commitTxt();};
      body.querySelector('.ait').onclick=e=>aiStepTexts(e.currentTarget,r.name||document.getElementById('eName').value,s);
      const ckwrap=body.querySelector('.ckwrap'),ckbtn=body.querySelector('.ckbtn');
      ckbtn.textContent=`☑ リスト${s.checklist.length?`(${s.checklist.length})`:''}`;
      function renderCkEdit(){
        ckwrap.innerHTML='';
        s.checklist.forEach((c,k)=>{
          const row=document.createElement('div');row.className='ckrow';
          row.innerHTML=`<span class="box">✓</span><span class="ckt">${esc(c.t)}</span><button class="ckdel">✕</button>`;
          row.querySelector('.ckdel').onclick=()=>{s.checklist.splice(k,1);syncShared(s);save();renderCkEdit();ckbtn.textContent=`☑ リスト${s.checklist.length?`(${s.checklist.length})`:''}`;updateSummary();};
          ckwrap.appendChild(row);
        });
        const addr=document.createElement('div');addr.className='ckaddrow';
        addr.innerHTML=`<input type="text" placeholder="チェック項目（例：財布）"><button class="btn btn-c btn-sm">追加</button>`;
        const inp=addr.querySelector('input');
        const commit=()=>{const v=inp.value.trim();if(!v)return;s.checklist.push({t:v});syncShared(s);save();renderCkEdit();ckbtn.textContent=`☑ リスト(${s.checklist.length})`;updateSummary();ckwrap.querySelector('.ckaddrow input').focus();};
        addr.querySelector('button').onclick=commit;
        inp.onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing&&e.keyCode!==229)commit();};
        ckwrap.appendChild(addr);
      }
      ckbtn.onclick=()=>{const shown=ckwrap.style.display!=='none';ckwrap.style.display=shown?'none':'block';if(!shown)renderCkEdit();};
      const chips=body.querySelector('.chips');
      if(!s.texts.length)chips.innerHTML='<span class="muted">まだありません。</span>';
      s.texts.forEach((t,j)=>{
        const c=document.createElement('span');c.className='txtchip';
        c.innerHTML=`${esc(t)}<button>✕</button>`;
        c.querySelector('button').onclick=()=>{s.texts.splice(j,1);syncShared(s);save();renderSteps();};
        chips.appendChild(c);
      });
    }
    el.appendChild(d);
  });
  enableDrag(el,'.steprow',ids=>{
    r.steps.sort((a,b)=>ids.indexOf(a.id)-ids.indexOf(b.id));
    save();renderSteps();sfxSlam();
  });
}
function addStep(){
  const r=D.routines.find(x=>x.id===editId);
  const s={id:uid(),name:'',emoji:'✅',sec:60,texts:[]};r.steps.push(s);stepEditId=s.id;
  save();renderSteps();
}
function refreshStepTarget(target){
  if(target==='run'&&run){
    snapshotRunMessages();refreshRunMessageTargets();
    if(run.checklistMode){renderRoutineChecklist();updateRemain();return;}
    document.getElementById('runProg').textContent=`ステップ ${run.idx+1} / ${run.r.steps.length}`;
    renderUpcoming();
  }else renderSteps();
}
function addRunStep(){
  if(!run||run.microEntry)return;
  const input=document.getElementById('runNewStepInput');
  const name=input.value.trim();
  if(!name){toast('追加するステップ名を入力してね');input.focus();return;}
  const sec=Number(document.getElementById('runNewStepSec').value);
  if(!Number.isInteger(sec)||sec<5||sec>86400){toast('時間は5〜86400秒で入力してね');return;}
  run.r.steps.push({id:uid(),name,emoji:'✅',sec,memo:'',texts:[],checklist:[]});
  input.value='';save();refreshStepTarget('run');sfxDone();
  toast(`＋ 「${name}」をこのあとに追加しました`);input.focus();
}
const PRESET_STEPS=[
 {name:'水を一杯飲む',emoji:'💧',sec:60,texts:['起き抜けの一杯は脳のスターターキー。']},
 {name:'歯みがき',emoji:'🪥',sec:180,texts:['3分の歯みがきは未来の自分への投資。奥歯までていねいに！']},
 {name:'洗顔・スキンケア',emoji:'🧼',sec:180,texts:['顔を洗うとスイッチが入る。今日も始めよう！']},
 {name:'薬・サプリを飲む',emoji:'💊',sec:60,texts:['飲んだ？よし、未来の自分が感謝してる。']},
 {name:'ストレッチ',emoji:'🧘',sec:180,texts:['体をほぐすと頭もほぐれる。呼吸を忘れずに。']},
 {name:'スクワット',emoji:'🏋️',sec:120,texts:['今日の1回が明日の脚をつくる！']},
 {name:'食器洗い',emoji:'🍽️',sec:300,texts:['シンクが空だと心も軽い。音楽でも聴きながらどうぞ。']},
 {name:'洗濯物を回す',emoji:'🧺',sec:120,texts:['ボタンを押すだけで家事が進む。機械に働いてもらおう！']},
 {name:'洗濯物を干す・たたむ',emoji:'👕',sec:420,texts:['たたみながら今日のことを整理するのもアリ。']},
 {name:'部屋の片付け5分',emoji:'🧹',sec:300,texts:['5分だけ。全部やらなくていい、目の前の1つから。']},
 {name:'ゴミをまとめる',emoji:'🗑️',sec:180,texts:['ゴミが出ていくと運気も回る、気がする！']},
 {name:'持ち物チェック',emoji:'🎒',sec:120,texts:['忘れ物ゼロで出発できたら今日はもう勝ち。'],checklist:['財布','スマホ','鍵','イヤホン']},
 {name:'今日の予定を確認',emoji:'📅',sec:120,texts:['予定を先に見た人は、一日を運転する側に回れる。']},
 {name:'日記・振り返り3分',emoji:'📓',sec:180,texts:['3行でいい。今日の自分に一言残そう。']},
 {name:'水分補給',emoji:'🥤',sec:30,texts:['脳の8割は水分。補給、補給！']},
 {name:'アンちゃんのお世話',emoji:'🦜',sec:300,texts:['アンちゃんが待ってるよ。小鳥の世話は最高のマインドフルネス。']},
];
function openLib(target='edit'){
  const r=target==='run'&&run?run.r:D.routines.find(x=>x.id===editId);
  if(!r)return;
  const el=document.getElementById('libList');el.innerHTML='';
  const items=[],sharedItems=new Map();
  for(const rt of D.routines)for(const s of rt.steps){
    if(!(s.name||'').trim())continue;
    const existing=s.sharedId?sharedItems.get(s.sharedId):null;
    if(existing){if(!existing.from.some(x=>x.id===rt.id))existing.from.push(rt);continue;}
    const item={from:[rt],step:s};items.push(item);
    if(s.sharedId)sharedItems.set(s.sharedId,item);
  }
  if(!items.length){el.innerHTML='<p class="muted">まだ登録済みステップがありません。</p>';}
  items.forEach(({from,step})=>{
    const secLabel=step.sec>=60?`${Math.floor(step.sec/60)}分${step.sec%60?step.sec%60+'秒':''}`:`${step.sec}秒`;
    const d=document.createElement('div');d.className='librow';
    const sources=from.map(rt=>`${rt.emoji||'📝'}${rt.name}${rt.id===r.id?'（このルーチン）':''}`).join('・');
    d.innerHTML=`<span>${esc(step.emoji||'✅')}</span><span class="ln">${esc(step.name)}</span>
      <span class="lr">${esc(sources)}${step.sharedId?' / 🔗共有':''} / ${esc(secLabel)} / 💬${step.texts.length}</span>
      <button class="add">複製</button><button class="add lk">🔗共有</button>`;
    d.querySelector('.add:not(.lk)').onclick=()=>{
      r.steps.push({id:uid(),name:step.name,emoji:step.emoji,sec:step.sec,memo:step.memo||'',texts:[...step.texts],checklist:(step.checklist||[]).map(c=>({t:c.t}))});
      save();refreshStepTarget(target);openLib(target);sfxDone();toast(`📚 「${step.name}」を複製しました（独立コピー）`);
    };
    d.querySelector('.lk').onclick=()=>{
      if(!step.sharedId)step.sharedId=uid();
      r.steps.push({id:uid(),sharedId:step.sharedId,name:step.name,emoji:step.emoji,sec:step.sec,memo:step.memo||'',texts:[...step.texts],checklist:(step.checklist||[]).map(c=>({t:c.t}))});
      save();refreshStepTarget(target);openLib(target);sfxDone();toast(`🔗 「${step.name}」を共有で追加（編集が連動します）`);
    };
    el.appendChild(d);
  });
  // プリセット（日常ステップ）
  const ph=document.createElement('h2');ph.textContent='🧰 プリセット（日常ステップ）';ph.style.marginTop='9px';
  el.appendChild(ph);
  for(const p of PRESET_STEPS){
    const secLabel=p.sec>=60?`${Math.floor(p.sec/60)}分${p.sec%60?p.sec%60+'秒':''}`:`${p.sec}秒`;
    const d=document.createElement('div');d.className='librow';
    d.innerHTML=`<span>${esc(p.emoji)}</span><span class="ln">${esc(p.name)}</span>
      <span class="lr">${esc(secLabel)}${p.checklist?' / ☑'+p.checklist.length:''}</span>
      <button class="add">＋追加</button>`;
    d.querySelector('.add').onclick=()=>{
      r.steps.push({id:uid(),name:p.name,emoji:p.emoji,sec:p.sec,memo:'',texts:[...p.texts],checklist:(p.checklist||[]).map(t=>({t}))});
      save();refreshStepTarget(target);sfxDone();toast(`🧰 「${p.name}」を追加しました`);
    };
    el.appendChild(d);
  }
  document.getElementById('libModal').classList.add('show');
}
function saveRoutine(){
  const r=D.routines.find(x=>x.id===editId);
  r.name=document.getElementById('eName').value.trim()||'名前なしルーチン';
  r.emoji=document.getElementById('eEmoji').value.trim()||'📝';
  save();toast('💾 保存しました');
  document.querySelector('.tabbar button').click();
}
function delRoutine(){
  const now=Date.now();for(const log of liveLogs(D.journeyLogs)){if(log.routineId===editId&&!log.returnedAt&&!log.completedAt){log.choice='dismissed';log.updatedAt=now;}}
  D.routines=D.routines.filter(x=>x.id!==editId);
  save();document.querySelector('.tabbar button').click();
}
