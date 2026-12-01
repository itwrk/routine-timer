/* ============ data ============ */
const KEY='rvt_v1',ACTIVE_STOPWATCH_KEY=KEY+'_activeStopwatch';
const uid=()=>Array.from(crypto.getRandomValues(new Uint8Array(16)),byte=>byte.toString(16).padStart(2,'0')).join('');
function stableHash(text){let h=2166136261;for(let i=0;i<text.length;i++){h^=text.charCodeAt(i);h=Math.imul(h,16777619);}return(h>>>0).toString(36);}
const today=()=>{const d=new Date();return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;};
const HABIT_TIME_PRESETS=[
  {id:'all',label:'終日',optionLabel:'終日',startTime:'',endTime:''},
  {id:'morning',label:'朝',optionLabel:'朝（0時〜12時）',startTime:'00:00',endTime:'12:00'},
  {id:'daytime',label:'昼',optionLabel:'昼（11時〜18時）',startTime:'11:00',endTime:'18:00'},
  {id:'night',label:'夜',optionLabel:'夜（17時〜0時）',startTime:'17:00',endTime:'00:00'},
  {id:'custom',label:'自由設定',optionLabel:'自由設定',startTime:'',endTime:''}
];
function habitPresetById(id){return HABIT_TIME_PRESETS.find(p=>p.id===id)||null;}
function normalizeHabitTimes(values){return[...new Set((Array.isArray(values)?values:[]).map(v=>String(v||'').trim()).filter(v=>/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(v)))].sort();}
function normalizeHabit(h){
  const normalized=Object.assign({guide:'',link:'',scheduleMode:'daily',weekdays:[0,1,2,3,4,5,6],showDate:'',timePreset:'',startTime:'',endTime:'',times:[],createdAt:0},h||{});
  normalized.weekdays=Array.isArray(normalized.weekdays)?normalized.weekdays.map(Number).filter(n=>n>=0&&n<=6):[0,1,2,3,4,5,6];
  normalized.times=normalizeHabitTimes(normalized.times);
  normalized.createdAt=Math.max(0,Number(normalized.createdAt)||0);
  if(!habitPresetById(normalized.timePreset))normalized.timePreset=normalized.startTime||normalized.endTime?'custom':'all';
  const preset=habitPresetById(normalized.timePreset);
  if(preset&&preset.id!=='custom'){
    normalized.startTime=preset.startTime;normalized.endTime=preset.endTime;
  }
  return normalized;
}
function normalizeHabitLog(log){
  const n=Object.assign({id:uid(),habitId:'',habitName:'',date:'',slot:'',time:'',completedAt:0,memo:'',xpAward:0,updatedAt:0,deletedAt:null},log||{});
  n.slot=/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(String(n.slot||''))?String(n.slot):'';
  n.memo=String(n.memo||'').slice(0,500);n.completedAt=Math.max(0,Number(n.completedAt)||0);
  n.xpAward=Math.max(0,Math.floor(Number(n.xpAward)||0));n.updatedAt=Math.max(0,Number(n.updatedAt)||n.completedAt);
  return n;
}
function normalizeSimpleNote(note){
  const now=Date.now(),n=Object.assign({id:uid(),title:'',body:'',createdAt:now,updatedAt:now,deletedAt:null},note||{});
  n.id=String(n.id||uid());n.title=String(n.title||'').slice(0,120);n.body=String(n.body||'').slice(0,50000);
  n.createdAt=Math.max(0,Number(n.createdAt)||Number(n.updatedAt)||now);n.updatedAt=Math.max(n.createdAt,Number(n.updatedAt)||n.createdAt);
  n.deletedAt=Number(n.deletedAt)>0?Number(n.deletedAt):null;return n;
}
function normalizeTodayTaskLog(log){
  const n=Object.assign({id:uid(),taskId:'',taskName:'',date:'',time:'',completedAt:0,memo:'',xpAward:0,updatedAt:0,deletedAt:null},log||{});
  n.memo=String(n.memo||'').slice(0,500);n.completedAt=Math.max(0,Number(n.completedAt)||0);
  n.xpAward=Math.max(0,Math.floor(Number(n.xpAward)||0));n.updatedAt=Math.max(0,Number(n.updatedAt)||n.completedAt);
  return n;
}
function normalizeReward(reward){
  const now=Date.now(),n=Object.assign({id:uid(),name:'',emoji:'🎁',cost:10,note:'',createdAt:now,updatedAt:now,deletedAt:null},reward||{});
  n.name=String(n.name||'').trim().slice(0,60);n.emoji=String(n.emoji||'🎁').trim().slice(0,8)||'🎁';
  n.cost=Math.min(999999,Math.max(1,Math.floor(Number(n.cost)||1)));n.note=String(n.note||'').trim().slice(0,300);
  n.createdAt=Math.max(0,Number(n.createdAt)||now);n.updatedAt=Math.max(0,Number(n.updatedAt)||n.createdAt);
  return n;
}
function normalizeRewardRedemption(redemption){
  const now=Date.now(),n=Object.assign({id:uid(),rewardId:'',rewardName:'',rewardEmoji:'🎁',rewardNote:'',cost:0,redeemedAt:now,updatedAt:now,deletedAt:null},redemption||{});
  n.rewardName=String(n.rewardName||'ごほうび').slice(0,60);n.rewardEmoji=String(n.rewardEmoji||'🎁').slice(0,8)||'🎁';
  n.rewardNote=String(n.rewardNote||'').slice(0,300);n.cost=Math.max(0,Math.floor(Number(n.cost)||0));
  n.redeemedAt=Math.max(0,Number(n.redeemedAt)||now);n.updatedAt=Math.max(0,Number(n.updatedAt)||n.redeemedAt);
  return n;
}
function normalizeRewardPointEvent(event){
  const now=Date.now(),n=Object.assign({id:uid(),sourceId:'',label:'',amount:0,earnedAt:now,updatedAt:now,deletedAt:null},event||{});
  n.sourceId=String(n.sourceId||n.id||'').slice(0,160);n.label=String(n.label||'').slice(0,120);
  n.amount=Math.max(0,Math.floor(Number(n.amount)||0));n.earnedAt=Math.max(0,Number(n.earnedAt)||now);n.updatedAt=Math.max(0,Number(n.updatedAt)||n.earnedAt);
  return n;
}
function isOpeningRewardPointEvent(event){return !!event&&(event.id==='point-opening-v11'||event.sourceId==='opening-v11');}
function legacyXpOpeningCandidate(data){
  const events=Array.isArray(data&&data.rewardPointEvents)?data.rewardPointEvents:[];
  return (Number(data&&data.schemaVersion)||1)<11&&!events.some(isOpeningRewardPointEvent)?Math.floor(Number(data.xp)||0):0;
}
function ensureOpeningRewardPointSnapshot(data,minimum=0){
  if(!data)return;
  if(!Array.isArray(data.rewardPointEvents))data.rewardPointEvents=[];
  const openings=data.rewardPointEvents.filter(isOpeningRewardPointEvent),amount=Math.max(Math.floor(Number(minimum)||0),...openings.map(event=>Math.floor(Number(event.amount)||0)));
  if(amount<=0)return;
  const stamps=openings.flatMap(event=>[Number(event.earnedAt)||0,Number(event.updatedAt)||0]),stamp=Math.max(1,Number(data.updatedAt)||0,...stamps);
  const snapshot=normalizeRewardPointEvent({id:'point-opening-v11',sourceId:'opening-v11',label:'これまでのXPを引き継ぎ',amount,earnedAt:Math.max(1,...openings.map(event=>Number(event.earnedAt)||0),stamp),updatedAt:stamp});
  data.rewardPointEvents=data.rewardPointEvents.filter(event=>!isOpeningRewardPointEvent(event));data.rewardPointEvents.push(snapshot);
}
function liveRewards(){return (Array.isArray(D&&D.rewards)?D.rewards:[]).filter(r=>r&&!r.deletedAt&&r.name);}
function rewardPointsEarned(){
  const bySource=new Map();for(const event of liveLogs(D.rewardPointEvents)){const key=event.sourceId||event.id,prev=bySource.get(key);if(!prev||(event.updatedAt||0)>(prev.updatedAt||0))bySource.set(key,event);}
  return[...bySource.values()].reduce((sum,event)=>sum+Math.max(0,Number(event.amount)||0),0);
}
function rewardPointsSpent(){return liveLogs(D.rewardRedemptions).reduce((sum,r)=>sum+Math.max(0,Number(r.cost)||0),0);}
function rewardPointsAvailable(){return rewardPointsEarned()-rewardPointsSpent();}
function awardRewardPoints(amount,sourceId,label,earnedAt=Date.now()){
  const gain=Math.max(0,Math.floor(Number(amount)||0)),source=String(sourceId||'');if(!gain||!source)return 0;
  const id=`point-${stableHash(source)}`,existing=D.rewardPointEvents.find(event=>event.id===id||event.sourceId===source);
  if(existing&&!existing.deletedAt)return 0;
  const event=normalizeRewardPointEvent({id,sourceId:source,label,amount:gain,earnedAt,updatedAt:earnedAt});
  if(existing)Object.assign(existing,event,{deletedAt:null});else D.rewardPointEvents.unshift(event);
  return gain;
}
const DEFAULT_MOODS=[
  {id:'mood-good',emoji:'😊',label:'いい感じ'},{id:'mood-normal',emoji:'😐',label:'ふつう'},
  {id:'mood-tired',emoji:'😴',label:'眠い'},{id:'mood-hard',emoji:'😣',label:'しんどい'},
  {id:'mood-irritated',emoji:'😤',label:'イライラ'},{id:'mood-calm',emoji:'😌',label:'落ち着く'}
];
const MOOD_ACTIVITY_OPTIONS=[
  {id:'game',emoji:'🎮',label:'ゲーム'},
  {id:'ai',emoji:'🤖',label:'AI'},
  {id:'housework',emoji:'🧹',label:'家事'},
  {id:'outside',emoji:'🚶',label:'外出'},
  {id:'meal',emoji:'🍽',label:'食事'},
  {id:'rest',emoji:'🛋',label:'休憩・何もしてない'},
  {id:'other',emoji:'✏️',label:'その他'}
];
const defaultMoods=()=>DEFAULT_MOODS.map(m=>Object.assign({},m));
function normalizeMood(m){return Object.assign({id:uid(),emoji:'🙂',label:'気分'},m||{});}
function moodIntensity(value){
  if(value===null||value===undefined||typeof value==='boolean'||(typeof value==='string'&&!value.trim()))return null;
  const n=Number(value);return Number.isInteger(n)&&n>=0&&n<=10?n:null;
}
function normalizeMoodLog(log){
  const n=Object.assign({id:uid(),moodId:'',emoji:'🌡️',label:'気分',intensity:null,previousActivity:'',createdAt:0,updatedAt:0,deletedAt:null},log||{});
  n.id=String(n.id||uid());n.moodId=String(n.moodId||'');n.emoji=String(n.emoji||'🌡️').slice(0,16);n.label=String(n.label||'気分').trim().slice(0,30)||'気分';
  n.intensity=moodIntensity(n.intensity);n.previousActivity=String(n.previousActivity||'').slice(0,40);n.createdAt=Math.max(0,Number(n.createdAt)||0);n.updatedAt=Math.max(0,Number(n.updatedAt)||n.createdAt);
  n.deletedAt=Number(n.deletedAt)>0?Number(n.deletedAt):null;return n;
}
const moodActivityOption=id=>MOOD_ACTIVITY_OPTIONS.find(option=>option.id===id)||null;
const moodActivityLabel=id=>{const option=moodActivityOption(id);return option?`${option.emoji} ${option.label}`:'';};
let pendingMoodId=null;
let pendingMoodActivityLogId=null;
let moodActivityUnlockAt=0;
function clearMoodEntryDraft(){pendingMoodId=null;pendingMoodActivityLogId=null;moodActivityUnlockAt=0;}
function focusMoodButton(moodId){
  requestAnimationFrame(()=>{const btn=[...document.querySelectorAll('.screen.active .mood-btn')].find(item=>item.dataset.moodId===String(moodId??''));if(btn)btn.focus({preventScroll:true});});
}
function focusMoodActivityTitle(){
  requestAnimationFrame(()=>document.querySelector('.screen.active .mood-activity-title')?.focus({preventScroll:true}));
}

/* 食事・衝動の定数（normalizeData から参照されるため、必ず D の初期化より前に置く）
   ここを下へ動かすと load 時に TDZ の ReferenceError となり、全データが seed に戻る */
const MEAL_TAGS=[
  {id:'hungry_body',label:'まだ身体的に空腹'},{id:'fullness_lag',label:'満腹感が追いついていない'},
  {id:'want_taste',label:'味をもっと楽しみたい'},{id:'mouth_lonely',label:'口寂しい'},
  {id:'dont_want_end',label:'食事を終わらせたくない'},{id:'stress',label:'ストレス'},
  {id:'anxiety',label:'不安'},{id:'irritated',label:'イライラ'},{id:'fatigue',label:'疲労'},
  {id:'sleepy',label:'眠気'},{id:'bored',label:'退屈'},{id:'habit',label:'習慣'},{id:'unknown',label:'分からない'}
];
const MEAL_EFFORTS=[
  {id:'none',label:'何もしたくない'},{id:'microwave',label:'レンジだけ'},
  {id:'pan',label:'フライパン'},{id:'cook',label:'少し料理'}
];
const MEAL_CHANGES=[
  {id:'eased',label:'落ち着いた',emoji:'😌'},{id:'slightly',label:'少し落ち着いた',emoji:'🙂'},
  {id:'same',label:'変わらない',emoji:'😐'},{id:'stronger',label:'強くなった',emoji:'😖'}
];
const MEAL_WAIT_ACTIONS=[
  {id:'water',label:'水を飲んだ'},{id:'dishes',label:'片づけた'},
  {id:'tea',label:'お茶を飲んだ'},{id:'walk',label:'歩いた'},{id:'other',label:'その他'}
];
const MEAL_PLAN_SLOTS=[
  {id:'breakfast',emoji:'🌅',label:'朝',options:[
    {id:'mekabu_set',label:'めかぶセット'},{id:'bread_set',label:'パンセット'}
  ]},
  {id:'lunch',emoji:'☀️',label:'昼',options:[
    {id:'bento',label:'弁当'},{id:'pasta',label:'パスタ'},{id:'cup_noodle_pro',label:'カップヌードルPRO'}
  ]},
  {id:'dinner',emoji:'🌙',label:'夜',options:[
    {id:'sundubu',label:'スンドゥブ'},{id:'pork_edamame_veg',label:'豚肉・枝豆・野菜'},
    {id:'chicken_fried_rice',label:'鶏むね肉・チャーハン'}
  ]}
];
const URGE_SETTLERS=[
  {id:'water',label:'💧 水'},{id:'tea',label:'🍵 お茶'},{id:'coffee',label:'☕ コーヒー'},
  {id:'wait',label:'⏳ 時間'},{id:'move',label:'🚶 動いた'},
  {id:'distract',label:'🎮 別のこと'},{id:'other',label:'その他'}
];
const LOC_ONSETS=[
  {id:'before_seeing',label:'見る・炊く前'},{id:'seeing',label:'見る・炊く時'},
  {id:'serving',label:'よそう時'},{id:'first_bite',label:'食べ始め'},
  {id:'mid_meal',label:'食事の途中'},{id:'near_end',label:'一杯の終わり際'},
  {id:'refill_thought',label:'おかわりを考えた時'},{id:'after_refill',label:'おかわり後'},
  {id:'after_meal',label:'食事終了後'},{id:'unknown',label:'分からない'}
];
const LOC_FEATURES=[
  {id:'hard_to_stop',label:'止めたいのに続いた'},{id:'faster',label:'速度が上がった'},
  {id:'narrow_awareness',label:'意識が狭い・記憶が薄い'},{id:'past_full',label:'満腹でも動作が続いた'},
  {id:'driven',label:'食べ物に引っぱられた'}
];
const LOC_TRIGGERS=[
  {id:'food_running_out',label:'米・食べ物が減る'},{id:'meal_ending',label:'食事が終わる'},
  {id:'next_meal_fear',label:'次まで持たない不安'},{id:'food_visible',label:'残りが見える'},
  {id:'easy_refill',label:'すぐ追加できる'},{id:'strong_hunger',label:'強い空腹'},
  {id:'restriction_rebound',label:'制限の反動'},{id:'negative_affect',label:'不安・ストレス・疲れ'},
  {id:'unknown',label:'分からない'}
];
const MEAL_CASCADE_WINDOW_MS=90*60*1000;
const URGE_OPEN_EXPIRE_MS=6*60*60*1000;
const MEAL_SAFETY_WAIT_MS=10*60*1000;

const mealScore=v=>Number.isInteger(v)&&v>=0&&v<=10?v:null;
const urgeScore=v=>Number.isInteger(Number(v))&&Number(v)>=1?Math.min(5,Number(v)):null;
const liveLogs=arr=>(Array.isArray(arr)?arr:[]).filter(x=>x&&!x.deletedAt);
function tombstoneLog(arr,id){const it=arr.find(x=>x&&x.id===id);if(it){it.deletedAt=Date.now();it.updatedAt=it.deletedAt;}}
function normalizeJourneyLog(log){
  const n=Object.assign({id:uid(),at:Date.now(),updatedAt:0,type:'support',choice:'',routineId:'',routineName:'',dueAt:0,returnedAt:0,completedAt:0,stepIndex:0,stepRecords:[],skips:0,deletedAt:null},log||{});
  n.stepRecords=Array.isArray(n.stepRecords)?n.stepRecords.map(x=>Object.assign({},x)):[];
  return n;
}
function activityPageDefaultEmoji(title){return /ゲーム|game/i.test(String(title||''))?'🎮':'📄';}
function normalizeActivityPage(page){
  const source=page||{},fallback=String(source.title||'作業').trim().slice(0,80)||'作業';
  const n=Object.assign({id:uid(),title:fallback,emoji:activityPageDefaultEmoji(fallback),body:'',aliases:[],createdAt:Date.now(),updatedAt:0,deletedAt:null},source);
  n.title=String(n.title||fallback).trim().slice(0,80)||fallback;
  n.emoji=String(n.emoji||activityPageDefaultEmoji(n.title)).trim().slice(0,8)||activityPageDefaultEmoji(n.title);
  n.body=String(n.body||'').slice(0,20000);
  n.aliases=[...new Set((Array.isArray(n.aliases)?n.aliases:[]).map(x=>String(x||'').trim().slice(0,80)).filter(x=>x&&x!==n.title))].slice(-20);
  n.createdAt=Math.max(0,Number(n.createdAt)||Number(n.updatedAt)||Date.now());n.updatedAt=Math.max(0,Number(n.updatedAt)||n.createdAt);
  return n;
}
function normalizeStopwatchLog(log){
  const n=Object.assign({id:uid(),label:'',pageId:'',source:'',stepId:'',emoji:'',startedAt:0,endedAt:0,durationSec:0,updatedAt:0,deletedAt:null},log||{});
  n.label=String(n.label||'').trim().slice(0,80)||(n.source==='lifelog'?'無題':'作業');
  n.pageId=String(n.pageId||'').slice(0,80);
  n.stepId=String(n.stepId||'').slice(0,160);n.emoji=String(n.emoji||'').slice(0,16);
  n.startedAt=Math.max(0,Number(n.startedAt)||0);n.endedAt=Math.max(n.startedAt,Number(n.endedAt)||0);
  n.durationSec=Math.max(0,Number(n.durationSec)||Math.round((n.endedAt-n.startedAt)/1000));
  return n;
}
function normalizeRoutineRunLog(log){
  const n=Object.assign({id:uid(),routineId:'',routineName:'ルーチン',startedAt:0,endedAt:0,durationSec:0,status:'completed',endType:'legacy',done:0,total:0,skips:0,stepIndex:0,stepName:'',currentStepSec:0,stepTimes:[],source:'normal',microEntry:false,updatedAt:0,deletedAt:null},log||{});
  n.id=String(n.id||uid());n.routineId=String(n.routineId||'');n.routineName=String(n.routineName||'ルーチン').trim().slice(0,120)||'ルーチン';
  n.endedAt=Math.max(0,Number(n.endedAt)||0);n.durationSec=Math.max(0,Math.round(Number(n.durationSec)||0));
  n.startedAt=Math.max(0,Number(n.startedAt)||(n.endedAt?Math.max(0,n.endedAt-n.durationSec*1000):0));
  n.status=n.status==='interrupted'?'interrupted':'completed';
  n.endType=['auto','manual','interrupted','saved','legacy'].includes(n.endType)?n.endType:(n.status==='interrupted'?'interrupted':'legacy');
  if(n.status==='interrupted'&&!['interrupted','saved'].includes(n.endType))n.endType='interrupted';
  n.done=Math.max(0,Math.floor(Number(n.done)||0));n.total=Math.max(0,Math.floor(Number(n.total)||0));n.skips=Math.max(0,Math.floor(Number(n.skips)||0));
  n.stepIndex=Math.max(0,Math.floor(Number(n.stepIndex)||0));n.stepName=String(n.stepName||'').slice(0,120);n.currentStepSec=Math.max(0,Math.round(Number(n.currentStepSec)||0));
  n.stepTimes=Array.isArray(n.stepTimes)?n.stepTimes.map(x=>Object.assign({},x)):[];n.source=String(n.source||'normal').slice(0,40);n.microEntry=!!n.microEntry;
  n.updatedAt=Math.max(0,Number(n.updatedAt)||n.endedAt||Date.now());
  return n;
}
function normalizeBoredomLog(log){
  const n=Object.assign({id:uid(),targetSec:10,completedSec:0,completed:false,mode:'general',labels:[],discomfort:0,urge:0,startedAt:0,endedAt:0,updatedAt:0,deletedAt:null},log||{});
  n.id=String(n.id||uid());n.targetSec=[10,30,60,180].includes(Number(n.targetSec))?Number(n.targetSec):10;
  n.completedSec=Math.max(0,Math.round(Number(n.completedSec)||0));n.completed=!!n.completed;
  n.mode=n.mode==='cooking'?'cooking':'general';n.labels=[...new Set((Array.isArray(n.labels)?n.labels:[]).filter(x=>['bored','escape'].includes(x)))];
  n.discomfort=Math.max(0,Math.min(10,Math.round(Number(n.discomfort)||0)));n.urge=Math.max(0,Math.min(10,Math.round(Number(n.urge)||0)));
  n.startedAt=Math.max(0,Number(n.startedAt)||0);n.endedAt=Math.max(n.startedAt,Number(n.endedAt)||0);n.updatedAt=Math.max(0,Number(n.updatedAt)||n.endedAt||Date.now());
  return n;
}
const CURRENT_SCHEMA=18;
