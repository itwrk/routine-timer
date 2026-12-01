/* ============ 退屈耐性チャレンジ ============ */
const BOREDOM_DURATIONS=[10,30,60,180];
const BOREDOM_SENSES=['包丁の重さと、握っている手の位置を確認','まな板に当たる音とリズムをそのまま観察','食材の硬さ・抵抗・滑りやすさを確認','指先と刃の距離、反対の手の位置を確認'];
let boredomDraft={targetSec:10,mode:'general',finished:null},boredomTimer=null,homeBoredomOpen=false;
function boredomTime(sec){sec=Math.max(0,Math.ceil(sec));return sec<60?`${sec}秒`:`${Math.floor(sec/60)}:${String(sec%60).padStart(2,'0')}`;}
function boredomBest(){return liveLogs(D.boredomLogs).reduce((m,x)=>Math.max(m,Number(x.completedSec)||0),0);}
function boredomNextTarget(){const best=boredomBest();return BOREDOM_DURATIONS.find(x=>x>best)||180;}
function setBoredomDuration(sec){if(D.activeBoredom)return;boredomDraft.targetSec=BOREDOM_DURATIONS.includes(sec)?sec:10;renderBoredomCards();}
function setBoredomMode(mode){if(D.activeBoredom)return;boredomDraft.mode=mode==='cooking'?'cooking':'general';renderBoredomCards();}
function startBoredomChallenge(mode){
  if(D.activeBoredom)return;
  const targetSec=boredomDraft.targetSec||10;
  D.activeBoredom={id:uid(),targetSec,mode:mode==='cooking'?'cooking':boredomDraft.mode,labels:[],startedAt:Date.now()};boredomDraft.finished=null;save();startBoredomTimer();renderBoredomCards();
}
function startBoredomTimer(){clearInterval(boredomTimer);if(!D.activeBoredom)return;boredomTimer=setInterval(()=>{renderBoredomCards();const a=D.activeBoredom;if(a&&(Date.now()-a.startedAt)/1000>=a.targetSec)finishBoredomChallenge(true);},250);}
function labelBoredom(kind){const a=D.activeBoredom;if(!a)return;if(!a.labels.includes(kind))a.labels.push(kind);save();renderBoredomCards();toast(kind==='bored'?'🏷️「退屈きた」と気づいた':'🏷️「逃げたい感じきた」と気づいた');}
function finishBoredomChallenge(auto=false){
  const a=D.activeBoredom;if(!a)return;clearInterval(boredomTimer);boredomTimer=null;
  const completedSec=Math.min(a.targetSec,Math.max(0,Math.round((Date.now()-a.startedAt)/1000)));
  boredomDraft.finished={...a,completedSec,completed:completedSec>=a.targetSec,endedAt:Date.now()};D.activeBoredom=null;save();renderBoredomCards();
  if(auto){sfxDone();burst();}
}
function saveBoredomResult(btn){
  const f=boredomDraft.finished;if(!f)return;
  const card=btn&&btn.closest('.boredom-card'),discomfort=Number(card?.querySelector('.boredom-discomfort')?.value||0),urge=Number(card?.querySelector('.boredom-urge')?.value||0),before=boredomBest();
  const log=normalizeBoredomLog({...f,discomfort,urge,updatedAt:Date.now()});D.boredomLogs.unshift(log);if(D.boredomLogs.length>1000)D.boredomLogs.length=1000;
  boredomDraft.finished=null;boredomDraft.targetSec=log.completed?BOREDOM_DURATIONS.find(x=>x>log.targetSec)||180:log.targetSec;save();renderBoredomCards();
  toast(log.completedSec>before?'🏆 自己ベスト更新！':'🧠 その場にいた分を記録しました');
}
function boredomScoreOptions(){return Array.from({length:11},(_,i)=>`<option value="${i}">${i}</option>`).join('');}
function boredomCardHtml(forCooking=false){
  const active=D.activeBoredom,finished=boredomDraft.finished,best=boredomBest(),logs=liveLogs(D.boredomLogs).sort((a,b)=>b.endedAt-a.endedAt).slice(0,3);
  if(finished){return `<div class="boredom-head"><strong>${finished.completed?'🏁 設定時間、その場にいた！':'🌱 ここまでを保存'}</strong><span class="boredom-pb">${finished.completedSec}/${finished.targetSec}秒</span></div><p class="boredom-help"><b>不快感が下がっていなくても成功条件は変わりません。</b> 今の強さを記録します。</p><label class="boredom-score-row"><span>不快感 0〜10</span><select class="boredom-discomfort">${boredomScoreOptions()}</select></label><label class="boredom-score-row"><span>逃げたい衝動 0〜10</span><select class="boredom-urge">${boredomScoreOptions()}</select></label><button class="btn btn-p btn-full btn-sm" type="button" data-action-click="saveBoredomResult-086e5c3a">記録する</button>`;}
  if(active){const elapsed=Math.max(0,(Date.now()-active.startedAt)/1000),remain=Math.max(0,active.targetSec-elapsed),sense=BOREDOM_SENSES[Math.floor(elapsed/4)%BOREDOM_SENSES.length];return `<div class="boredom-head"><strong>🧠 ${active.mode==='cooking'?'料理中・安全優先':'退屈と一緒に作業中'}</strong><span class="boredom-pb">${Math.min(active.targetSec,Math.floor(elapsed))}/${active.targetSec}秒</span></div><div class="boredom-clock">${boredomTime(remain)}</div><div class="boredom-message">${active.mode==='cooking'?`🔪 ${esc(sense)}<br><small>注意をそらす課題や音声はありません。安全な手元を最優先。</small>`:'不快感を消そうとしなくてOK。気づいて名前をつけ、いまの作業を続ける。'}</div><div class="boredom-label-btns"><button class="btn btn-g" type="button" data-action-click="labelBoredom-27eaf764">🏷️ 退屈きた${active.labels.includes('bored')?' ✓':''}</button><button class="btn btn-g" type="button" data-action-click="labelBoredom-73affda4">🏷️ 逃げたい感じきた${active.labels.includes('escape')?' ✓':''}</button></div><button class="text-link" type="button" data-action-click="finishBoredomChallenge-54e2e910">ここまでを記録して終了</button>`;}
  const mode=forCooking?'cooking':boredomDraft.mode,next=boredomNextTarget();return `<div class="boredom-head"><strong>🧠 退屈耐性チャレンジ</strong><span class="boredom-pb">自己ベスト ${boredomTime(best)}</span></div><p class="boredom-help">成功は「楽になること」ではなく、<b>不快感があるまま設定時間その場にいて、作業を続けること。</b></p><div class="boredom-presets">${BOREDOM_DURATIONS.map(s=>`<button class="boredom-chip ${boredomDraft.targetSec===s?'on':''}" type="button" data-action-click="setBoredomDuration-86e79fc9" data-action-click-args="${actionArgs(s)}">${s<60?s+'秒':s/60+'分'}${s===next?' ★':''}</button>`).join('')}</div>${forCooking?'<div class="boredom-message">🔪 料理中モード：包丁の重さ、まな板の音、食材の硬さ、手の位置を静かに実況します。音声課題は使いません。</div>':`<div class="boredom-mode"><button class="boredom-chip ${mode==='general'?'on':''}" type="button" data-action-click="setBoredomMode-aee07ba2">🧩 通常</button><button class="boredom-chip ${mode==='cooking'?'on':''}" type="button" data-action-click="setBoredomMode-46a00827">🔪 料理中</button></div>`}<button class="btn btn-c btn-full btn-sm" type="button" data-action-click="startBoredomChallenge-454cd2d4" data-action-click-args="${actionArgs(mode)}" style="margin-top:7px">▶ ${boredomTime(boredomDraft.targetSec)} 始める</button>${logs.length?`<div class="boredom-history">${logs.map(x=>`<div class="boredom-log"><span>${x.completed?'✅':'🌱'} ${x.completedSec}/${x.targetSec}秒${x.mode==='cooking'?'・料理':''}</span><span>不快 ${x.discomfort}・衝動 ${x.urge}</span></div>`).join('')}</div>`:''}`;}
function toggleHomeBoredom(){homeBoredomOpen=!homeBoredomOpen;renderMoodButtons();renderBoredomCards();}
function renderBoredomCards(){
  const home=document.getElementById('boredomCard'),panel=document.getElementById('moodBoredomPanel'),meal=document.getElementById('mealBoredomCard');
  if(D.activeBoredom||boredomDraft.finished)homeBoredomOpen=true;
  if(home)home.innerHTML=boredomCardHtml(false);
  if(panel)panel.hidden=!homeBoredomOpen;
  if(meal)meal.innerHTML=boredomCardHtml(true);
}

function openFoodChat(){
  showScreen('scr-food-chat');
  window.scrollTo({top:0,behavior:'smooth'});
}
function closeFoodChat(){
  showScreen('scr-meal');
  window.scrollTo({top:0,behavior:'smooth'});
}
function foodChatPlainText(){
  const messages=[...document.querySelectorAll('#foodChatTranscript .food-chat-message')];
  return ['摂食についての対話（2026年8月8日〜9日）',...messages.map(message=>{
    const speaker=message.querySelector('.food-chat-speaker');
    const body=message.querySelector('.food-chat-bubble');
    return `${speaker?speaker.textContent.trim():''}\n${body?body.innerText.trim():''}`;
  })].join('\n\n');
}
function copyFoodChat(){
  if(!navigator.clipboard||!navigator.clipboard.writeText){toast('このブラウザではコピーできません');return;}
  navigator.clipboard.writeText(foodChatPlainText()).then(()=>toast('📋 対話全文をコピーしました')).catch(()=>toast('コピーできませんでした'));
}
function openManage(section){
  const btn=document.querySelector('.tabbar button[data-scr="scr-set"]');
  tab(btn);
  if(section==='memos')requestAnimationFrame(()=>document.getElementById('allMemoCard').scrollIntoView({behavior:'smooth',block:'start'}));
  if(section==='moods')requestAnimationFrame(()=>document.getElementById('moodManageCard').scrollIntoView({behavior:'smooth',block:'start'}));
  if(section==='rewards')requestAnimationFrame(()=>document.getElementById('rewardManageCard').scrollIntoView({behavior:'smooth',block:'start'}));
  if(section==='mealTemplates')requestAnimationFrame(()=>document.getElementById('mealTemplateManageCard').scrollIntoView({behavior:'smooth',block:'start'}));
  if(section==='foodItems')requestAnimationFrame(()=>document.getElementById('foodItemManageCard').scrollIntoView({behavior:'smooth',block:'start'}));
  if(section==='sync')requestAnimationFrame(()=>document.getElementById('syncSettingsCard').scrollIntoView({behavior:'smooth',block:'start'}));
}
