function normalizeActiveStopwatch(raw){
  if(!raw||!Number.isFinite(Number(raw.startedAt))||Number(raw.startedAt)<=0)return null;
  const active=Object.assign({id:uid(),label:'',pageId:'',source:'',stepId:'',emoji:'',updatedAt:0},raw,{startedAt:Number(raw.startedAt)});
  active.label=String(active.label||'').slice(0,80);active.pageId=String(active.pageId||'').slice(0,80);
  return active;
}
function persistActiveStopwatch(){localStorage.setItem(ACTIVE_STOPWATCH_KEY,JSON.stringify(D.activeStopwatch));}
function restoreLocalStopwatch(migrate=false){
  // 計測状態は端末専用。古いタブによる全体データの保存から開始時刻を守る。
  try{
    const raw=localStorage.getItem(ACTIVE_STOPWATCH_KEY);
    if(raw===null){if(migrate)persistActiveStopwatch();return;}
    D.activeStopwatch=normalizeActiveStopwatch(JSON.parse(raw));
    // 終了ログの保存直後に画面が閉じても、完了した計測を再開しない。
    if(D.activeStopwatch&&D.stopwatchLogs.some(log=>log.id===D.activeStopwatch.id&&log.endedAt>0)){
      D.activeStopwatch=null;persistActiveStopwatch();
    }
  }catch(e){} // 読めない場合は、メモリ上の計測状態を維持する。
}
function normalizeData(raw){
  const d=Object.assign({moods:defaultMoods(),moodLogs:[]},raw||{});
  d.apiUsage=apiUsageMerge(d.apiUsage);
  d.lifePlan=normalizeLifePlan(d.lifePlan);
  d.settings=Object.assign({aiModel:'gpt-6.1-sol',rate:1,voiceVolume:1,sfxVolume:.45,moti:true,sound:true,repeatSpeech:false,timerMuted:false,youTubeAudio:false,calLog:'auto',aiCommentPrompt:'',aiCommentDays:30,aiCommentMeals:true,aiCommentNotion:false,notionBridgeUrl:'',notionBridgeKey:''},d.settings||{});
  d.settings.aiModel='gpt-6.1-sol';
  d.settings.youTubeAudio=d.settings.youTubeAudio===true;
  d.settings.aiCommentPrompt=String(d.settings.aiCommentPrompt||'').slice(0,4000);
  d.settings.aiCommentDays=[0,7,30,90].includes(Number(d.settings.aiCommentDays))?Number(d.settings.aiCommentDays):30;
  d.settings.aiCommentMeals=!!d.settings.aiCommentMeals;
  d.settings.aiCommentNotion=!!d.settings.aiCommentNotion;
  d.aiComments=(Array.isArray(d.aiComments)?d.aiComments:[]).filter(x=>x&&typeof x.text==='string'&&Number(x.createdAt)>0).map(x=>Object.assign({},x,{text:x.text.slice(0,12000)})).sort((a,b)=>b.createdAt-a.createdAt).slice(0,20);
  d.routines=Array.isArray(d.routines)?d.routines:[];
  d.hitokoto=Array.isArray(d.hitokoto)?d.hitokoto:[];
  d.logs=Array.isArray(d.logs)?d.logs:[];
  d.xp=Math.max(0,Math.floor(Number(d.xp)||0));
  d.personalNotes=Array.isArray(d.personalNotes)?d.personalNotes:[];
  d.simpleNotes=(Array.isArray(d.simpleNotes)?d.simpleNotes:[]).map(normalizeSimpleNote);
  d.moods=(Array.isArray(d.moods)?d.moods:defaultMoods()).map(normalizeMood);
  d.moodLogs=(Array.isArray(d.moodLogs)?d.moodLogs:[]).filter(log=>log&&typeof log==='object'&&!Array.isArray(log)&&Object.keys(log).length).map(normalizeMoodLog);
  d.habits=(Array.isArray(d.habits)?d.habits:[]).map(normalizeHabit);
  d.habitLogs=(Array.isArray(d.habitLogs)?d.habitLogs:[]).map(normalizeHabitLog);
  d.todayTasks=(Array.isArray(d.todayTasks)?d.todayTasks:[]).map(task=>Object.assign({guide:''},task));
  d.todayTaskLogs=(Array.isArray(d.todayTaskLogs)?d.todayTaskLogs:[]).map(normalizeTodayTaskLog);
  d.rewards=(Array.isArray(d.rewards)?d.rewards:[]).map(normalizeReward);
  d.rewardRedemptions=(Array.isArray(d.rewardRedemptions)?d.rewardRedemptions:[]).map(normalizeRewardRedemption);
  d.rewardPointEvents=(Array.isArray(d.rewardPointEvents)?d.rewardPointEvents:[]).map(normalizeRewardPointEvent);
  d.journeyLogs=(Array.isArray(d.journeyLogs)?d.journeyLogs:[]).map(normalizeJourneyLog);
  d.stopwatchLogs=(Array.isArray(d.stopwatchLogs)?d.stopwatchLogs:[]).map(normalizeStopwatchLog);
  d.routineRunLogs=(Array.isArray(d.routineRunLogs)?d.routineRunLogs:[]).map(normalizeRoutineRunLog);
  d.boredomLogs=(Array.isArray(d.boredomLogs)?d.boredomLogs:[]).map(normalizeBoredomLog);
  d.activityPages=(Array.isArray(d.activityPages)?d.activityPages:[]).map(normalizeActivityPage);
  d.activeStopwatch=normalizeActiveStopwatch(d.activeStopwatch);
  if(d.activeBoredom&&Number(d.activeBoredom.startedAt)>0){
    d.activeBoredom=Object.assign({id:uid(),targetSec:10,mode:'general',labels:[],startedAt:Date.now()},d.activeBoredom);
    d.activeBoredom.targetSec=[10,30,60,180].includes(Number(d.activeBoredom.targetSec))?Number(d.activeBoredom.targetSec):10;
    d.activeBoredom.mode=d.activeBoredom.mode==='cooking'?'cooking':'general';
    d.activeBoredom.labels=[...new Set((Array.isArray(d.activeBoredom.labels)?d.activeBoredom.labels:[]).filter(x=>['bored','escape'].includes(x)))];
  }else d.activeBoredom=null;
  delete d.badges;
  return migrateData(d);
}

function migrateData(d){
  const from=Number(d.schemaVersion)||1;
  if(from<2){
    if(!Array.isArray(d.mealSessions))d.mealSessions=[];
    if(!Array.isArray(d.mealTemplates)||!d.mealTemplates.length)d.mealTemplates=builtinMealTemplates();
    if(!Array.isArray(d.foodRules))d.foodRules=[];
  }
  if(from<3){
    if(!Array.isArray(d.urgeLogs))d.urgeLogs=[];
    if(!Array.isArray(d.foodItems))d.foodItems=[];
    if(!Array.isArray(d.wakeLogs))d.wakeLogs=[];
  }
  if(from<5&&!Array.isArray(d.locLogs))d.locLogs=[];
  if(from<6&&!Array.isArray(d.mealPlans))d.mealPlans=[];
  if(from<7&&!Array.isArray(d.journeyLogs))d.journeyLogs=[];
  if(from<8&&!Array.isArray(d.mealSafetyLogs))d.mealSafetyLogs=[];
  if(from<9&&!Array.isArray(d.stopwatchLogs))d.stopwatchLogs=[];
  if(from<10){if(!Array.isArray(d.rewards))d.rewards=[];if(!Array.isArray(d.rewardRedemptions))d.rewardRedemptions=[];}
  if(from<11){
    if(!Array.isArray(d.rewardPointEvents))d.rewardPointEvents=[];
    ensureOpeningRewardPointSnapshot(d,legacyXpOpeningCandidate(d));
  }
  if(from<12&&!Array.isArray(d.activityPages))d.activityPages=[];
  if(from<13){
    if(!Array.isArray(d.routineRunLogs))d.routineRunLogs=[];
    const known=new Set(d.routineRunLogs.map(log=>log.id));
    for(const old of d.logs){
      if(!old||typeof old!=='object')continue;
      const stamp=activityLogStamp(old),durationSec=Math.max(0,Number(old.durationSec)||Math.max(0,Number(old.durationMin)||0)*60);
      const id=String(old.runLogId||uid());old.runLogId=id;
      if(known.has(id))continue;
      d.routineRunLogs.push(normalizeRoutineRunLog({id,routineName:old.routine||'ルーチン',startedAt:Number(old.startedAt)||Math.max(0,stamp-durationSec*1000),endedAt:stamp,durationSec,status:'completed',endType:'legacy',done:old.done,total:old.total,skips:old.skips,stepTimes:old.stepTimes,source:'legacy',updatedAt:stamp||Date.now()}));
      known.add(id);
    }
  }
  if(from<14&&!Array.isArray(d.boredomLogs))d.boredomLogs=[];
  // 完走のみだった連携をライフログ・途中保存にも広げ、自動記録を一度だけ有効にする。
  if(from<18)d.settings.calLog='auto';
  d.mealSessions=(Array.isArray(d.mealSessions)?d.mealSessions:[]).map(normalizeMealSession);
  d.mealTemplates=(Array.isArray(d.mealTemplates)?d.mealTemplates:[]).map(normalizeMealTemplate);
  d.foodRules=(Array.isArray(d.foodRules)?d.foodRules:[]).map(normalizeFoodRule);
  d.urgeLogs=(Array.isArray(d.urgeLogs)?d.urgeLogs:[]).map(normalizeUrgeLog);
  d.foodItems=(Array.isArray(d.foodItems)?d.foodItems:[]).map(normalizeFoodItem).filter(f=>f.name||f.deletedAt);
  d.wakeLogs=(Array.isArray(d.wakeLogs)?d.wakeLogs:[]).map(normalizeWakeLog);
  d.locLogs=(Array.isArray(d.locLogs)?d.locLogs:[]).map(normalizeLocLog);
  d.mealPlans=(Array.isArray(d.mealPlans)?d.mealPlans:[]).map(normalizeMealPlan).filter(p=>p.date||p.deletedAt);
  d.mealSafetyLogs=(Array.isArray(d.mealSafetyLogs)?d.mealSafetyLogs:[]).map(normalizeMealSafetyLog);
  d.rewards=(Array.isArray(d.rewards)?d.rewards:[]).map(normalizeReward);
  d.rewardRedemptions=(Array.isArray(d.rewardRedemptions)?d.rewardRedemptions:[]).map(normalizeRewardRedemption);
  d.rewardPointEvents=(Array.isArray(d.rewardPointEvents)?d.rewardPointEvents:[]).map(normalizeRewardPointEvent);
  d.activityPages=(Array.isArray(d.activityPages)?d.activityPages:[]).map(normalizeActivityPage);
  d.boredomLogs=(Array.isArray(d.boredomLogs)?d.boredomLogs:[]).map(normalizeBoredomLog);
  d.mealPrefs=Object.assign(defaultMealPrefs(),d.mealPrefs||{});
  purgeMealTombstones(d);
  if(d.mealSessions.length>1000){
    d.mealSessions.sort((a,b)=>(a.startedAt||0)-(b.startedAt||0));
    d.mealSessions=d.mealSessions.slice(-1000);
  }
  if(d.urgeLogs.length>2000){d.urgeLogs.sort((a,b)=>(a.at||0)-(b.at||0));d.urgeLogs=d.urgeLogs.slice(-2000);}
  if(d.wakeLogs.length>400){d.wakeLogs.sort((a,b)=>(a.at||0)-(b.at||0));d.wakeLogs=d.wakeLogs.slice(-400);}
  if(d.locLogs.length>1000){d.locLogs.sort((a,b)=>(a.at||0)-(b.at||0));d.locLogs=d.locLogs.slice(-1000);}
  if(d.mealPlans.length>400){d.mealPlans.sort((a,b)=>String(a.date||'').localeCompare(String(b.date||'')));d.mealPlans=d.mealPlans.slice(-400);}
  if(d.mealSafetyLogs.length>1000){d.mealSafetyLogs.sort((a,b)=>(a.startedAt||0)-(b.startedAt||0));d.mealSafetyLogs=d.mealSafetyLogs.slice(-1000);}
  if(d.journeyLogs.length>1000){d.journeyLogs.sort((a,b)=>(a.at||0)-(b.at||0));d.journeyLogs=d.journeyLogs.slice(-1000);}
  if(d.stopwatchLogs.length>2000){d.stopwatchLogs.sort((a,b)=>(a.endedAt||0)-(b.endedAt||0));d.stopwatchLogs=d.stopwatchLogs.slice(-2000);}
  if(d.routineRunLogs.length>2000){d.routineRunLogs.sort((a,b)=>(a.endedAt||0)-(b.endedAt||0));d.routineRunLogs=d.routineRunLogs.slice(-2000);}
  if(d.activityPages.length>500){d.activityPages.sort((a,b)=>(a.updatedAt||0)-(b.updatedAt||0));d.activityPages=d.activityPages.slice(-500);}
  if(d.boredomLogs.length>1000){d.boredomLogs.sort((a,b)=>(a.endedAt||0)-(b.endedAt||0));d.boredomLogs=d.boredomLogs.slice(-1000);}
  d.schemaVersion=CURRENT_SCHEMA;
  return d;
}
function purgeMealTombstones(d){
  const limit=Date.now()-60*24*60*60*1000;
  for(const k of ['mealSessions','mealTemplates','foodRules','urgeLogs','foodItems','wakeLogs','locLogs','mealPlans','mealSafetyLogs','personalNotes','simpleNotes','moodLogs','habitLogs','todayTaskLogs','journeyLogs','stopwatchLogs','routineRunLogs','activityPages','boredomLogs'])d[k]=(Array.isArray(d[k])?d[k]:[]).filter(x=>!x||!x.deletedAt||x.deletedAt>limit);
}

const seed=()=>({
  routines:[{
    id:uid(),name:'朝のルーチン',emoji:'🌅',steps:[
      {id:uid(),name:'水を一杯飲む',emoji:'💧',sec:60,texts:['起き抜けの水は脳のスターターキー。飲んだ瞬間からあなたは勝っている！']},
      {id:uid(),name:'アンちゃんのお世話',emoji:'🦜',sec:300,texts:['アンちゃんが待ってるよ。小鳥の世話は最高のマインドフルネス。','餌と水のチェック、今日もありがとう！']},
      {id:uid(),name:'歯みがき',emoji:'🪥',sec:180,texts:['歯みがき3分は未来の自分への投資。奥歯もしっかりね！']},
      {id:uid(),name:'スクワット',emoji:'🏋️',sec:120,texts:['毎日スクワットの人は強い。今日の1回が明日の脚をつくる！']},
      {id:uid(),name:'今日の予定を確認',emoji:'📅',sec:120,texts:['予定を先に見た人は、一日を運転する側に回れる。']},
    ]
  }],
  hitokoto:['始めた時点で50点、続いてる今は80点！','完璧じゃなくていい、進んでいればいい。','ドーパミンは行動の後からやってくる。まず動こう！'],
  personalNotes:[],simpleNotes:[],
  moods:defaultMoods(),moodLogs:[],
  habits:[],habitLogs:[],
  todayTasks:[],todayTaskLogs:[],
  rewards:[],rewardRedemptions:[],rewardPointEvents:[],
  journeyLogs:[],
  stopwatchLogs:[],routineRunLogs:[],activityPages:[],boredomLogs:[],activeBoredom:null,activeStopwatch:null,
  schemaVersion:18,
  mealSessions:[],
  mealTemplates:builtinMealTemplates(),
  foodRules:[],
  urgeLogs:[],foodItems:[],wakeLogs:[],locLogs:[],mealPlans:[],mealSafetyLogs:[],
  mealPrefs:defaultMealPrefs(),
  logs:[], xp:0, combo:0,
  settings:{rate:1.0,voiceVolume:1,sfxVolume:.45,moti:true,sound:true,repeatSpeech:false,timerMuted:false}
});
const rvtStoredData=rvtReadStoredData(localStorage,KEY,normalizeData,seed);
let D=rvtStoredData.data;
restoreLocalStopwatch(true);
localStorage.setItem(KEY,JSON.stringify(D));
/* ── 同期設定のプリセット ──
   URLは配布してよいが、合言葉は必ず端末側だけに保存する。 */
const PRESET_SYNC={url:'https://script.google.com/macros/s/AKfycbxatFVReQMHQ82U_GWCVR4AtOW10bjUlydxG5NBG1J_Sgwr9BhqY-TBiU40Sxhs_Pq4Tg/exec',key:''  /* 公開リポジトリのため合言葉は埋め込まない。初回だけURL #sync=...|合言葉 で設定 */,auto:true};
if(PRESET_SYNC.url&&!(D.settings.syncUrl||'').trim()){
  D.settings.syncUrl=PRESET_SYNC.url;D.settings.syncKey=PRESET_SYNC.key;D.settings.autoSync=PRESET_SYNC.auto;
}
/* 完了主義ひとこと（v2追加分・初回のみ既存プールへ合流） */
const HITOKOTO_V2=[
  '終わらせた60点は、出さなかった100点に勝つ。',
  '完璧主義は明日の自分に丸投げ、完了主義は今の自分にごほうび。',
  '雑でもいい。今日のぶんを閉じよう。',
  '「とりあえず完了」と言える人がいちばん遠くまで行く。',
  '直すのは出したあとでいい。まず完了！',
  '80点で世界は十分まわる。',
  '完了の数だけ、自信は増える。',
  '始める前の10分より、終わらせる1分。',
  '今日の合格ラインは「やった」それだけ。'
];
if(!D.hitokotoV2){
  D.hitokoto=D.hitokoto||[];
  for(const t of HITOKOTO_V2)if(!D.hitokoto.includes(t))D.hitokoto.push(t);
  D.hitokotoV2=1;localStorage.setItem(KEY,JSON.stringify(D));
}
/* URLハッシュからの取り込み: index.html#sync=<GAS URL>|<合言葉> で開くと自動保存 */
let rvtSyncSetupError='';
try{if(rvtSyncFromHash(location.hash,D.settings))localStorage.setItem(KEY,JSON.stringify(D));}
catch(error){rvtSyncSetupError=error.message;}
finally{if(location.hash.startsWith('#sync='))history.replaceState(null,'',location.pathname+location.search);}
if(rvtStoredData.recoveryKey){D.settings.autoSync=false;localStorage.setItem(KEY,JSON.stringify(D));}
const save=()=>{apiUsagePreserveLocal();D.updatedAt=Date.now();localStorage.setItem(KEY,JSON.stringify(D));scheduleAutoPush();};
