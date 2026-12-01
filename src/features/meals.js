/* ============ 🍽 MEAL SUPPORT ============ */
function builtinMealTemplates(){
  return [
    {id:'tpl-bought',name:'買ってきた食事',emoji:'🛒',items:[],effortLevel:'none',builtin:true,useCount:0,lastUsedAt:0,createdAt:0,updatedAt:0,deletedAt:null},
    {id:'tpl-light',name:'軽めの食事',emoji:'🥣',items:[],effortLevel:'microwave',builtin:true,useCount:0,lastUsedAt:0,createdAt:0,updatedAt:0,deletedAt:null},
    {id:'tpl-warm',name:'温めるだけの食事',emoji:'♨️',items:[],effortLevel:'microwave',builtin:true,useCount:0,lastUsedAt:0,createdAt:0,updatedAt:0,deletedAt:null},
    {id:'tpl-free',name:'自由入力',emoji:'✏️',items:[],effortLevel:'',builtin:true,useCount:0,lastUsedAt:0,createdAt:0,updatedAt:0,deletedAt:null}
  ];
}
function defaultMealPrefs(){
  return {defaultWaitSec:300,askBeforeState:'optional',speakOnWaitEnd:true,soundOnWaitEnd:true,
    includeInChatGptCsv:true,csvIncludeItems:true,csvIncludeNotes:true,showTimelineDetail:true,
    lastPlace:'home',lastWatching:null,csvIncludeUrges:true,askStartTiming:true,updatedAt:0};
}
function mealNumber(v,fallback=0){const n=Number(v);return Number.isFinite(n)?n:fallback;}
function mealTagIds(){return ['hungry_body','fullness_lag','want_taste','mouth_lonely','dont_want_end','stress','anxiety','irritated','fatigue','sleepy','bored','habit','unknown'];}
function normalizeMealTags(tags){
  const allowed=mealTagIds();
  return [...new Set((Array.isArray(tags)?tags:[]).filter(x=>allowed.includes(x)))];
}
function normalizeMealItem(i){
  const n=Object.assign({name:'',amount:''},i||{});
  n.name=String(n.name||'').slice(0,40);
  n.amount=String(n.amount||'').slice(0,20);
  return n;
}
function normalizeMealWait(w){
  const n=Object.assign({id:uid(),plannedSec:300,startedAt:0,endsAt:0,completedAt:null,endedBy:null,actions:[]},w||{});
  n.id=String(n.id||uid());
  n.plannedSec=Math.max(1,mealNumber(n.plannedSec,300));
  n.startedAt=mealNumber(n.startedAt,0);
  n.endsAt=mealNumber(n.endsAt,0);
  if(!n.endsAt||n.endsAt<n.startedAt)n.endsAt=n.startedAt+n.plannedSec*1000;
  n.completedAt=n.completedAt==null?null:mealNumber(n.completedAt,null);
  n.endedBy=['time','calm','still_hungry','cancel'].includes(n.endedBy)?n.endedBy:null;
  const allowed=['water','dishes','tea','walk','other'];
  n.actions=[...new Set((Array.isArray(n.actions)?n.actions:[]).filter(x=>allowed.includes(x)))];
  return n;
}
function normalizeMealSession(s){
  const n=Object.assign({
    id:uid(),startedAt:0,endedAt:null,updatedAt:0,deletedAt:null,status:'closed',label:'食事',templateId:null,
    items:[],effortLevel:'',before:null,afterMeal:null,waits:[],afterWait:null,extra:null,note:'',
    startTiming:null,place:null,watching:null
  },s||{});
  n.id=String(n.id||uid());
  n.startedAt=mealNumber(n.startedAt,0);
  n.endedAt=n.endedAt==null?null:mealNumber(n.endedAt,null);
  n.updatedAt=mealNumber(n.updatedAt,n.startedAt||Date.now());
  n.deletedAt=n.deletedAt==null?null:mealNumber(n.deletedAt,null);
  if(!['eating','waiting','closed'].includes(n.status))n.status='closed';
  n.label=String(n.label||'食事').slice(0,60);
  n.templateId=n.templateId==null?null:String(n.templateId);
  n.items=Array.isArray(n.items)?n.items.map(normalizeMealItem):[];
  n.effortLevel=['none','microwave','pan','cook'].includes(n.effortLevel)?n.effortLevel:'';
  if(!['before','during',null].includes(n.startTiming))n.startTiming=null;
  if(!['home','out',null].includes(n.place))n.place=null;
  if(typeof n.watching!=='boolean')n.watching=null;
  if(n.before&&typeof n.before==='object')n.before={
    hunger:mealScore(n.before.hunger),sleepiness:mealScore(n.before.sleepiness),stress:mealScore(n.before.stress),at:mealNumber(n.before.at,n.startedAt)
  };else n.before=null;
  if(n.afterMeal&&typeof n.afterMeal==='object')n.afterMeal={
    urge:urgeScore(n.afterMeal.urge),tags:normalizeMealTags(n.afterMeal.tags),at:mealNumber(n.afterMeal.at,n.endedAt||n.startedAt)
  };else n.afterMeal=null;
  n.waits=Array.isArray(n.waits)?n.waits.map(normalizeMealWait):[];
  if(n.afterWait&&typeof n.afterWait==='object')n.afterWait={
    urge:urgeScore(n.afterWait.urge),change:['eased','slightly','same','stronger'].includes(n.afterWait.change)?n.afterWait.change:null,
    tags:normalizeMealTags(n.afterWait.tags),at:mealNumber(n.afterWait.at,n.updatedAt)
  };else n.afterWait=null;
  if(n.extra&&typeof n.extra==='object')n.extra={
    ate:typeof n.extra.ate==='boolean'?n.extra.ate:null,
    when:['before_wait','after_wait'].includes(n.extra.when)?n.extra.when:null,
    items:Array.isArray(n.extra.items)?n.extra.items.map(normalizeMealItem):[],at:mealNumber(n.extra.at,n.updatedAt)
  };else n.extra=null;
  n.note=String(n.note||'').slice(0,280);
  return n;
}
function normalizeMealSafetyLog(log){
  const n=Object.assign({id:uid(),startedAt:0,endsAt:0,completedAt:null,updatedAt:0,deletedAt:null,
    beforeFear:null,status:'waiting',outcome:null},log||{});
  n.id=String(n.id||uid());n.startedAt=mealNumber(n.startedAt,0);n.endsAt=mealNumber(n.endsAt,n.startedAt+600000);
  n.completedAt=n.completedAt==null?null:mealNumber(n.completedAt,null);n.updatedAt=mealNumber(n.updatedAt,n.startedAt||Date.now());
  n.deletedAt=n.deletedAt==null?null:mealNumber(n.deletedAt,null);n.beforeFear=urgeScore(n.beforeFear);
  n.status=['waiting','check','closed'].includes(n.status)?n.status:'closed';
  n.outcome=['okay','somewhat','scared','added','stopped',null].includes(n.outcome)?n.outcome:null;
  return n;
}
function normalizeMealTemplate(t){
  const n=Object.assign({id:uid(),name:'食事',emoji:'🍽',items:[],effortLevel:'',builtin:false,useCount:0,lastUsedAt:0,createdAt:0,updatedAt:0,deletedAt:null},t||{});
  n.id=String(n.id||uid());n.name=String(n.name||'食事').slice(0,60);n.emoji=String(n.emoji||'🍽').slice(0,8);
  n.items=Array.isArray(n.items)?n.items.map(normalizeMealItem):[];
  n.effortLevel=['none','microwave','pan','cook'].includes(n.effortLevel)?n.effortLevel:'';
  n.builtin=!!n.builtin;n.useCount=Math.max(0,mealNumber(n.useCount,0));n.lastUsedAt=mealNumber(n.lastUsedAt,0);
  n.createdAt=mealNumber(n.createdAt,0);n.updatedAt=mealNumber(n.updatedAt,n.createdAt);n.deletedAt=n.deletedAt==null?null:mealNumber(n.deletedAt,null);
  return n;
}
function normalizeFoodRule(r){
  const n=Object.assign({id:uid(),text:'',pinned:false,source:'manual',createdAt:0,updatedAt:0,deletedAt:null},r||{});
  n.id=String(n.id||uid());n.text=String(n.text||'').slice(0,120);n.pinned=!!n.pinned;
  n.source=n.source==='suggested'?'suggested':'manual';n.createdAt=mealNumber(n.createdAt,0);
  n.updatedAt=mealNumber(n.updatedAt,n.createdAt);n.deletedAt=n.deletedAt==null?null:mealNumber(n.deletedAt,null);
  return n;
}
function normalizeUrgeLog(u){
  const n=Object.assign({id:uid(),at:0,updatedAt:0,deletedAt:null,strength:null,phase:'standalone',mealSessionId:null,
    outcome:null,resolvedAt:null,settledBy:[],items:[],tags:[],place:null,watching:null,note:'',rechecks:[]},u||{});
  n.id=String(n.id||uid());n.at=mealNumber(n.at,0);n.updatedAt=mealNumber(n.updatedAt,n.at||Date.now());
  n.deletedAt=n.deletedAt==null?null:mealNumber(n.deletedAt,null);n.strength=urgeScore(n.strength);
  if(!['standalone','cascade'].includes(n.phase))n.phase='standalone';
  n.mealSessionId=n.mealSessionId==null?null:String(n.mealSessionId);
  if(!['ate','settled','open',null].includes(n.outcome))n.outcome=null;
  n.resolvedAt=n.resolvedAt==null?null:mealNumber(n.resolvedAt,null);
  const settlerIds=['water','tea','coffee','wait','move','distract','other'];
  n.settledBy=[...new Set((Array.isArray(n.settledBy)?n.settledBy:[]).filter(x=>settlerIds.includes(x)))];
  n.items=Array.isArray(n.items)?n.items.map(normalizeMealItem):[];n.tags=normalizeMealTags(n.tags);
  if(!['home','out',null].includes(n.place))n.place=null;if(typeof n.watching!=='boolean')n.watching=null;
  n.note=String(n.note||'').slice(0,140);
  n.rechecks=(Array.isArray(n.rechecks)?n.rechecks:[]).map(x=>mealNumber(x,0)).filter(x=>x>0).slice(-30);
  return n;
}
function normalizeFoodItem(f){
  const n=Object.assign({id:uid(),name:'',emoji:'🥨',useCount:0,lastUsedAt:0,createdAt:0,updatedAt:0,deletedAt:null},f||{});
  n.id=String(n.id||uid());n.name=String(n.name||'').trim().slice(0,40);n.emoji=String(n.emoji||'🥨').slice(0,8);
  n.useCount=Math.max(0,mealNumber(n.useCount,0));n.lastUsedAt=mealNumber(n.lastUsedAt,0);n.createdAt=mealNumber(n.createdAt,0);
  n.updatedAt=mealNumber(n.updatedAt,n.createdAt||Date.now());n.deletedAt=n.deletedAt==null?null:mealNumber(n.deletedAt,null);return n;
}
function normalizeWakeLog(w){
  const n=Object.assign({id:uid(),date:'',at:0,updatedAt:0,deletedAt:null},w||{});
  n.id=String(n.id||uid());n.date=String(n.date||'').slice(0,10);n.at=mealNumber(n.at,0);
  n.updatedAt=mealNumber(n.updatedAt,n.at||Date.now());n.deletedAt=n.deletedAt==null?null:mealNumber(n.deletedAt,null);return n;
}
function normalizeLocLog(log){
  const n=Object.assign({id:uid(),at:0,updatedAt:0,deletedAt:null,mealSessionId:null,strength:null,onset:null,
    hunger:null,scarcityFear:null,secureMore:null,endingDistress:null,distress:null,restriction:null,
    features:[],triggers:[],place:null,alone:null,food:'',note:''},log||{});
  n.id=String(n.id||uid());n.at=mealNumber(n.at,0);n.updatedAt=mealNumber(n.updatedAt,n.at||Date.now());
  n.deletedAt=n.deletedAt==null?null:mealNumber(n.deletedAt,null);n.mealSessionId=n.mealSessionId==null?null:String(n.mealSessionId);
  for(const k of ['strength','hunger','scarcityFear','secureMore','endingDistress','distress','restriction'])n[k]=mealScore(n[k]);
  n.onset=LOC_ONSETS.some(x=>x.id===n.onset)?n.onset:null;
  n.features=[...new Set((Array.isArray(n.features)?n.features:[]).filter(id=>LOC_FEATURES.some(x=>x.id===id)))];
  n.triggers=[...new Set((Array.isArray(n.triggers)?n.triggers:[]).filter(id=>LOC_TRIGGERS.some(x=>x.id===id)))];
  if(!['home','out',null].includes(n.place))n.place=null;if(typeof n.alone!=='boolean')n.alone=null;
  n.food=String(n.food||'').trim().slice(0,100);n.note=String(n.note||'').trim().slice(0,280);return n;
}
function normalizeMealPlan(plan){
  const n=Object.assign({id:'',date:'',slots:{},createdAt:0,updatedAt:0,deletedAt:null},plan||{});
  n.date=String(n.date||'').slice(0,10);n.id=String(n.id||`meal-plan-${n.date||uid()}`);
  const source=n.slots&&typeof n.slots==='object'?n.slots:{},slots={};
  for(const slot of MEAL_PLAN_SLOTS){
    const raw=source[slot.id]&&typeof source[slot.id]==='object'?source[slot.id]:{};
    const valid=new Set(slot.options.map(option=>option.id));
    const selected=[...new Set((Array.isArray(raw.selected)?raw.selected:[]).filter(id=>valid.has(id)))];
    slots[slot.id]={selected,confirmed:!!raw.confirmed&&selected.length>0};
  }
  n.slots=slots;n.createdAt=mealNumber(n.createdAt,0);n.updatedAt=mealNumber(n.updatedAt,n.createdAt||Date.now());
  n.deletedAt=n.deletedAt==null?null:mealNumber(n.deletedAt,null);return n;
}

function openUrge(){return D.urgeLogs.find(u=>u.outcome==='open'&&!u.deletedAt)||null;}
function expireOldOpenUrges(){
  const lim=Date.now()-URGE_OPEN_EXPIRE_MS;let changed=false,now=Date.now();
  for(const u of D.urgeLogs)if(u.outcome==='open'&&u.at<lim){u.outcome=null;u.updatedAt=now;changed=true;}
  if(changed)save();
}
function registerFoodItem(name){
  name=String(name||'').trim().slice(0,40);if(!name)return null;
  let f=D.foodItems.find(x=>!x.deletedAt&&x.name===name),now=Date.now();
  if(!f){f=normalizeFoodItem({name,createdAt:now,updatedAt:now});D.foodItems.push(f);}
  f.useCount=(Number(f.useCount)||0)+1;f.lastUsedAt=now;f.updatedAt=now;
  if(D.foodItems.filter(x=>!x.deletedAt).length>200){
    const worst=D.foodItems.filter(x=>!x.deletedAt).sort((a,b)=>(a.useCount||0)-(b.useCount||0)||(a.lastUsedAt||0)-(b.lastUsedAt||0))[0];
    if(worst&&worst!==f){worst.deletedAt=now;worst.updatedAt=now;}
  }
  return f;
}
function todayWake(){const key=localDateKey(new Date());return D.wakeLogs.find(w=>!w.deletedAt&&w.date===key)||null;}
function recordWake(){
  let w=todayWake();const now=Date.now();
  if(w){w.at=now;w.updatedAt=now;}else D.wakeLogs.push(normalizeWakeLog({date:localDateKey(new Date()),at:now,updatedAt:now}));
  save();renderMealCard();renderRecallCard();renderActivityTimeline();toast('☀️ '+new Date(now).toTimeString().slice(0,5)+' 起床を記録しました');
}

let mealState={
  waitTimer:null,activeId:null,view:'idle',tagOpen:false,beforeOpen:false,freeOpen:false,tplEditId:null,
  pendingStart:null,tplDraftItems:[],tplDraftMeta:null,beforeDetailOpen:false,ruleOpen:false,finishedWaitId:null,
  urgeOpen:false,urgeDraft:null,pendingUrgeId:null,foodQuickAddOpen:false,learnedItems:new Set(),foodEditId:null,
  locOpen:false,locDraft:null,locInfoOpen:true,locDetailOpen:false,
  safetyView:'idle',safetyFear:null,safetyTimer:null,safetyFinishedId:null,safetyDoneId:null
};

function touchUrge(u){if(!u)return;u.updatedAt=Date.now();save();}
function renderUrgeUi(){renderMealCard();renderMealActive();renderRecallCard();}
function startUrgeFlow(phase='standalone',mealSessionId=null){
  mealState.urgeOpen=true;
  mealState.urgeDraft={strength:null,phase:phase==='cascade'?'cascade':'standalone',mealSessionId:mealSessionId||null,mode:'strength',targetId:null,itemInputOpen:false,
    place:D.mealPrefs.lastPlace??null,watching:D.mealPrefs.lastWatching??null};
  renderUrgeUi();
}
function startUrgeWithStrength(v){startUrgeFlow('standalone',null);setUrgeStrength(v);}
function closeUrgeFlow(){mealState.urgeOpen=false;mealState.urgeDraft=null;renderUrgeUi();}
function setUrgeStrength(v){
  if(!mealState.urgeDraft)return;
  mealState.urgeDraft.strength=urgeScore(Number(v));mealState.urgeDraft.mode='outcome';renderUrgeUi();
}
function setUrgeContext(field,value){
  const d=mealState.urgeDraft;if(!d)return;const now=Date.now();
  if(field==='place'&&['home','out'].includes(value)){d.place=value;D.mealPrefs.lastPlace=value;}
  else if(field==='watching'&&typeof value==='boolean'){d.watching=value;D.mealPrefs.lastWatching=value;}
  else return;
  D.mealPrefs.updatedAt=now;save();renderUrgeUi();
}
function commitUrge(outcome,extraFields={}){
  const draft=mealState.urgeDraft||{},now=Date.now();
  const u=normalizeUrgeLog(Object.assign({id:uid(),at:now,updatedAt:now,deletedAt:null,
    strength:urgeScore(draft.strength),phase:draft.phase||'standalone',mealSessionId:draft.mealSessionId||null,
    outcome,resolvedAt:(outcome==='ate'||outcome==='settled')?now:null,
    place:draft.place??D.mealPrefs.lastPlace??null,watching:draft.watching??D.mealPrefs.lastWatching??null},extraFields));
  D.urgeLogs.unshift(u);
  mealState.urgeOpen=false;mealState.urgeDraft=null;
  save();renderUrgeUi();renderActivityTimeline();
  toast(outcome==='open'?'👀 また聞きます':outcome==='settled'?'😌 記録しました':'⚡ 記録しました');
  return u;
}
function urgeToMeal(){
  const u=commitUrge('ate');
  mealState.pendingUrgeId=u.id;
  // 衝動が強いときにタップ数を増やさない。前回の食事があればそのまま開始へ進む
  if(latestClosedMeal()){requestMealStart('same');return;}
  mealState.freeOpen=true;renderUrgeUi();showScreen('scr-meal');
}
function beginUrgeItems(targetId=null){
  const u=targetId?D.urgeLogs.find(x=>x.id===targetId&&!x.deletedAt):null;
  if(targetId&&!u)return;
  const base=u||mealState.urgeDraft||{};
  mealState.urgeOpen=true;
  mealState.urgeDraft={strength:base.strength,phase:base.phase||'standalone',mealSessionId:base.mealSessionId||null,
    mode:'items',targetId:u?u.id:null,itemInputOpen:false,place:base.place??D.mealPrefs.lastPlace??null,watching:base.watching??D.mealPrefs.lastWatching??null};
  renderUrgeUi();
}
function resolveOpenUrge(kind){
  const u=openUrge();if(!u)return;
  if(kind==='still'){
    u.rechecks.push(Date.now());if(u.rechecks.length>30)u.rechecks=u.rechecks.slice(-30);
    touchUrge(u);mealState.urgeOpen=false;mealState.urgeDraft=null;renderUrgeUi();renderActivityTimeline();
    toast('👀 まだ続いてる、を記録しました');return;
  }
  mealState.urgeOpen=true;
  mealState.urgeDraft={strength:u.strength,phase:u.phase,mealSessionId:u.mealSessionId,
    mode:kind==='settled'?'settlers':'items',targetId:u.id,itemInputOpen:false,place:u.place,watching:u.watching};
  renderUrgeUi();
}
function addUrgeSettler(id){
  const draft=mealState.urgeDraft||{},u=D.urgeLogs.find(x=>x.id===draft.targetId&&!x.deletedAt);if(!u)return;
  if(id&&URGE_SETTLERS.some(x=>x.id===id)&&!u.settledBy.includes(id))u.settledBy.push(id);
  u.outcome='settled';if(!u.resolvedAt)u.resolvedAt=Date.now();touchUrge(u);mealState.urgeOpen=false;mealState.urgeDraft=null;renderUrgeUi();renderActivityTimeline();toast('📗 記録しました');
}
function addUrgeItem(name){
  name=String(name||'').trim().slice(0,40);if(!name)return;
  const draft=mealState.urgeDraft||{},item={name,amount:''};
  if(draft.targetId){
    const u=D.urgeLogs.find(x=>x.id===draft.targetId&&!x.deletedAt);if(!u)return;
    u.outcome='ate';if(!u.resolvedAt)u.resolvedAt=Date.now();if(!u.items.some(x=>x.name===name))u.items.push(item);registerFoodItem(name);touchUrge(u);
    mealState.urgeOpen=false;mealState.urgeDraft=null;renderUrgeUi();renderActivityTimeline();toast('📗 記録しました');return;
  }
  registerFoodItem(name);commitUrge('ate',{items:[item]});
}
function addUrgeItemFromInput(){const input=document.getElementById('urgeItemInput');addUrgeItem(input?input.value:'');}
function showUrgeItemInput(){if(!mealState.urgeDraft)return;mealState.urgeDraft.itemInputOpen=true;renderUrgeUi();}

function activeMealSession(){
  const list=D.mealSessions.filter(s=>!s.deletedAt&&s.status!=='closed').sort((a,b)=>(b.updatedAt||b.startedAt||0)-(a.updatedAt||a.startedAt||0));
  if(list.length>1){
    const now=Date.now();
    for(const s of list.slice(1)){s.status='closed';s.updatedAt=now;}
    save();
  }
  const active=list[0]||null;
  mealState.activeId=active?active.id:null;
  return active;
}
function activeWait(){
  const s=activeMealSession();if(!s||!Array.isArray(s.waits)||!s.waits.length)return null;
  const w=s.waits[s.waits.length-1];return w&&w.completedAt===null?w:null;
}
function syncMealViewFromData(){
  const previous=mealState.activeId;
  const s=activeMealSession();
  if(!s){if(mealState.view!=='timing')mealState.view='idle';mealState.activeId=null;return null;}
  if(previous!==s.id||mealState.view==='idle'){
    if(s.status==='waiting')mealState.view='waiting';
    else if(s.extra&&s.extra.ate)mealState.view='extra';
    else if(s.endedAt)mealState.view='afterMeal';
    else mealState.view='eating';
  }
  return s;
}
function touchMeal(s){s.updatedAt=Date.now();save();}
function cloneMealItems(items){return (Array.isArray(items)?items:[]).map(i=>({name:i.name||'',amount:i.amount||''}));}
function latestClosedMeal(){
  return D.mealSessions.filter(s=>!s.deletedAt&&s.status==='closed').sort((a,b)=>(b.startedAt||0)-(a.startedAt||0))[0]||null;
}
function recentCascadeSession(){
  const active=activeMealSession();
  if(active&&['afterMeal','afterWait'].includes(mealState.view))return active;
  const closed=latestClosedMeal();
  return closed&&Date.now()-(closed.updatedAt||closed.endedAt||closed.startedAt||0)<=MEAL_CASCADE_WINDOW_MS?closed:null;
}
function startCascadeUrge(sessionId){
  const s=D.mealSessions.find(x=>x.id===sessionId&&!x.deletedAt);if(!s)return;
  startUrgeFlow('cascade',s.id);
}
function startMealSession(templateId){
  const template=D.mealTemplates.find(t=>t.id===templateId&&!t.deletedAt);
  if(!template){toast('食事テンプレが見つかりません');return null;}
  const now=Date.now();
  const s=normalizeMealSession({id:uid(),startedAt:now,updatedAt:now,status:'eating',label:template.name,
    templateId:template.id,items:cloneMealItems(template.items),effortLevel:template.effortLevel});
  D.mealSessions.push(s);template.useCount=(Number(template.useCount)||0)+1;template.lastUsedAt=now;template.updatedAt=now;
  mealState.activeId=s.id;mealState.view='eating';mealState.pendingStart=null;save();renderMealCard();renderMeal();toast('🍽 食事をはじめました');
  return s;
}
function startMealSessionSameAsLast(){
  const last=latestClosedMeal();
  if(!last){showScreen('scr-meal');return null;}
  const now=Date.now();
  const s=normalizeMealSession({id:uid(),startedAt:now,updatedAt:now,status:'eating',label:last.label,
    templateId:last.templateId,items:cloneMealItems(last.items),effortLevel:last.effortLevel});
  D.mealSessions.push(s);mealState.activeId=s.id;mealState.view='eating';mealState.pendingStart=null;
  save();renderMealCard();renderMeal();toast('🍽 食事をはじめました');return s;
}
function startFreeMealSession(name){
  const label=String(name||'').trim().slice(0,60);
  if(!label){toast('何を食べるか入力してね');return null;}
  const now=Date.now();
  const s=normalizeMealSession({id:uid(),startedAt:now,updatedAt:now,status:'eating',label,templateId:null,items:[],effortLevel:''});
  D.mealSessions.push(s);mealState.activeId=s.id;mealState.view='eating';mealState.freeOpen=false;mealState.pendingStart=null;
  save();renderMealCard();renderMeal();toast('🍽 食事をはじめました');return s;
}
function startQuickMealSession(timing){
  const now=Date.now();
  const s=normalizeMealSession({id:uid(),startedAt:now,updatedAt:now,status:'eating',label:'食事',
    templateId:null,items:[],effortLevel:'',startTiming:timing==='during'?'during':'before'});
  D.mealSessions.push(s);mealState.activeId=s.id;mealState.view='eating';mealState.freeOpen=false;mealState.pendingStart=null;
  save();renderMealCard();renderMeal();toast('🍽 食事をはじめました');return s;
}
function requestQuickMealStart(timing){requestMealStart('quick',timing==='during'?'during':'before');}
function requestMealStart(kind,value){
  const active=activeMealSession();
  if(active){mealState.pendingStart={kind,value:value??null};mealState.view='conflict';renderMealCard();renderMeal();return;}
  prepareMealStart(kind,value);
}
function prepareMealStart(kind,value){
  if(kind==='quick')return executeMealStart(kind,value);
  if(D.mealPrefs.askStartTiming){
    mealState.pendingStart={kind,value:value??null};mealState.view='timing';renderMealCard();renderMealActive();renderMealStart();return null;
  }
  return executeMealStart(kind,value);
}
function finishStart(timing){
  const pending=mealState.pendingStart;if(!pending)return null;
  mealState.pendingStart=null;
  const s=executeMealStart(pending.kind,pending.value);
  if(s){s.startTiming=timing==='during'?'during':'before';touchMeal(s);renderMealCard();renderMeal();}
  return s;
}
function cancelMealStart(){mealState.pendingStart=null;mealState.pendingUrgeId=null;mealState.view='idle';renderMealCard();renderMealActive();renderMealStart();}
function executeMealStart(kind,value){
  let s=null;
  if(kind==='quick')s=startQuickMealSession(value);
  else if(kind==='same')s=startMealSessionSameAsLast();
  else if(kind==='free')s=startFreeMealSession(value);
  else s=startMealSession(value);
  if(s){
    if(s.place===null)s.place=D.mealPrefs.lastPlace??null;
    if(s.watching===null)s.watching=D.mealPrefs.lastWatching??null;
    if(mealState.pendingUrgeId){
      const u=D.urgeLogs.find(x=>x.id===mealState.pendingUrgeId&&!x.deletedAt);
      if(u){u.mealSessionId=s.id;touchUrge(u);}
      mealState.pendingUrgeId=null;
    }
    mealState.learnedItems=new Set();touchMeal(s);
  }
  return s;
}
function startFreeMealFromInput(){
  const input=document.getElementById('mealFreeInput');
  const value=String(input&&input.value||'').trim();if(!value){toast('何を食べるか入力してね');return;}
  requestMealStart('free',value);
}
function finishPreviousAndStart(){
  const pending=mealState.pendingStart,old=activeMealSession();
  if(old){stopMealWaitTimer();learnMealSessionItems(old);old.status='closed';old.updatedAt=Date.now();if(!old.endedAt)old.endedAt=Date.now();save();}
  mealState.activeId=null;mealState.view='idle';mealState.pendingStart=null;
  if(pending)prepareMealStart(pending.kind,pending.value);
}
function continueMealSession(){mealState.pendingStart=null;mealState.view='idle';syncMealViewFromData();renderMealCard();renderMeal();}
function setMealBefore(field,v){
  const s=activeMealSession();if(!s)return;
  if(!s.before)s.before={hunger:null,sleepiness:null,stress:null,at:Date.now()};
  if(['hunger','sleepiness','stress'].includes(field))s.before[field]=mealScore(Number(v));
  touchMeal(s);renderMealCard();renderMealActive();
}
function setMealContext(field,value){
  const s=activeMealSession();if(!s)return;const now=Date.now();
  if(field==='place'&&['home','out'].includes(value)){s.place=value;D.mealPrefs.lastPlace=value;}
  else if(field==='watching'&&typeof value==='boolean'){s.watching=value;D.mealPrefs.lastWatching=value;}
  else return;
  D.mealPrefs.updatedAt=now;touchMeal(s);renderMealCard();renderMealActive();
}
function endMealEating(){
  const s=activeMealSession();if(!s)return;
  if(!s.endedAt)s.endedAt=Date.now();mealState.view='afterMeal';touchMeal(s);renderMealCard();renderMealActive();toast('🍽 食べ終わりを記録しました');
}
function setAfterMealUrge(v){
  const s=activeMealSession();if(!s)return;
  const urge=urgeScore(Number(v));
  if(!s.afterMeal)s.afterMeal={urge,tags:[],at:Date.now()};else{s.afterMeal.urge=urge;s.afterMeal.at=Date.now();}
  mealState.view='afterMeal';touchMeal(s);renderMealCard();renderMealActive();
}
function startMealWait(sec){
  const s=activeMealSession();if(!s)return;
  const plannedSec=[300,600].includes(Number(sec))?Number(sec):Math.max(1,Number(sec)||D.mealPrefs.defaultWaitSec||300),now=Date.now();
  s.waits.push(normalizeMealWait({id:uid(),plannedSec,startedAt:now,endsAt:now+plannedSec*1000,completedAt:null,endedBy:null,actions:[]}));
  s.status='waiting';s.afterWait=null;mealState.view='waiting';mealState.finishedWaitId=null;touchMeal(s);startMealWaitTimer();renderMealCard();renderMealActive();
  toast(`⏳ ${Math.round(plannedSec/60)}分の待機をはじめました`);
}
function addWaitAction(actionId){
  const s=activeMealSession(),w=activeWait();if(!s||!w||!MEAL_WAIT_ACTIONS.some(a=>a.id===actionId))return;
  if(!w.actions.includes(actionId))w.actions.push(actionId);touchMeal(s);renderMealWaitBar(mealWaitRemainMs());
  const a=MEAL_WAIT_ACTIONS.find(x=>x.id===actionId);toast(`${actionId==='water'?'💧':'🍽'} ${a.label}を記録しました`);
}
function endMealWait(endedBy){
  const s=activeMealSession(),w=activeWait();if(!s||!w){stopMealWaitTimer();return;}
  w.completedAt=Date.now();w.endedBy=['time','calm','still_hungry','cancel'].includes(endedBy)?endedBy:'cancel';
  s.status='eating';mealState.view='afterWait';stopMealWaitTimer();touchMeal(s);renderMealWaitBar(0);renderMealCard();renderMealActive();
}
function setAfterWaitUrge(v){
  const s=activeMealSession();if(!s)return;const urge=urgeScore(Number(v));
  if(!s.afterWait)s.afterWait={urge,change:null,tags:[],at:Date.now()};else{s.afterWait.urge=urge;s.afterWait.at=Date.now();}
  mealState.view='afterWait';touchMeal(s);renderMealCard();renderMealActive();
}
function setMealChange(changeId){
  const s=activeMealSession();if(!s||!s.afterWait||!MEAL_CHANGES.some(c=>c.id===changeId))return;
  s.afterWait.change=changeId;s.afterWait.at=Date.now();mealState.view='afterWait';touchMeal(s);renderMealCard();renderMealActive();
}
function recordMealIncrease(){
  const s=activeMealSession();if(!s)return;
  s.note=[s.note,'次回は少し増やす'].filter(Boolean).join('／').slice(0,280);touchMeal(s);closeMealSession();
}
function toggleMealTag(target,tagId){
  const s=activeMealSession();if(!s||!MEAL_TAGS.some(t=>t.id===tagId))return;
  const obj=target==='afterWait'?s.afterWait:s.afterMeal;if(!obj)return;
  obj.tags=Array.isArray(obj.tags)?obj.tags:[];
  obj.tags=obj.tags.includes(tagId)?obj.tags.filter(x=>x!==tagId):[...obj.tags,tagId];
  touchMeal(s);renderMealCard();renderMealActive();
}
function setMealExtra(ate,when){
  const s=activeMealSession();if(!s)return;
  s.extra={ate:typeof ate==='boolean'?ate:null,when:when||null,items:[],at:Date.now()};touchMeal(s);
}
function chooseMealExtra(when){setMealExtra(true,when);mealState.view='extra';renderMealCard();renderMealActive();}
function addExtraItem(name){
  const s=activeMealSession();if(!s||!s.extra)return;
  const item=normalizeMealItem({name,amount:''});
  if(item.name&&!s.extra.items.some(i=>i.name===item.name))s.extra.items.push(item);
  touchMeal(s);renderMealCard();renderMealActive();
}
function learnMealSessionItems(s){
  for(const item of s&&Array.isArray(s.items)?s.items:[]){
    const name=String(item.name||'').trim();if(name&&!mealState.learnedItems.has(name)){registerFoodItem(name);mealState.learnedItems.add(name);}
  }
}
function closeMealSession(){
  const s=activeMealSession();if(!s)return;
  stopMealWaitTimer();learnMealSessionItems(s);s.status='closed';if(!s.endedAt)s.endedAt=Date.now();s.updatedAt=Date.now();mealState.activeId=null;mealState.view='idle';mealState.pendingStart=null;
  save();renderMealCard();renderRecallCard();renderMeal();toast('📗 今回の食事を記録しました');
}
function deleteMealSession(id){
  const s=D.mealSessions.find(x=>x.id===id);if(!s)return;
  const now=Date.now();s.deletedAt=now;s.updatedAt=now;s.status='closed';s.items=[];s.note='';
  if(s.afterMeal)s.afterMeal.tags=[];if(s.afterWait)s.afterWait.tags=[];if(s.extra)s.extra.items=[];
  if(mealState.activeId===id){stopMealWaitTimer();mealState.activeId=null;mealState.view='idle';}
  save();renderMealCard();renderMealFoodCard();renderMealHistory();renderMealActive();toast('🗑 食事の記録を削除しました');
}
function deleteAllMealSessions(){
  stopMealWaitTimer();stopMealSafetyTimer();const now=Date.now();
  for(const s of D.mealSessions){
    s.deletedAt=now;s.updatedAt=now;s.status='closed';s.items=[];s.note='';
    if(s.afterMeal)s.afterMeal.tags=[];if(s.afterWait)s.afterWait.tags=[];if(s.extra)s.extra.items=[];
  }
  for(const log of D.mealSafetyLogs){log.deletedAt=now;log.updatedAt=now;log.status='closed';}
  mealState.safetyView='idle';mealState.safetyFear=null;mealState.safetyDoneId=null;
  mealState.activeId=null;mealState.view='idle';save();renderMealWaitBar(0);renderMealCard();renderMeal();toast('🗑 食事の記録を削除しました');
}
function scrubUrgeLog(u,now){u.deletedAt=now;u.updatedAt=now;u.items=[];u.tags=[];u.settledBy=[];u.note='';}
function deleteUrgeLog(id){
  const u=D.urgeLogs.find(x=>x.id===id);if(!u)return;scrubUrgeLog(u,Date.now());
  save();renderMealCard();renderRecallCard();renderMealHistory();renderActivityTimeline();toast('🗑 衝動の記録を削除しました');
}
function deleteAllUrgeLogs(){
  const now=Date.now();for(const u of D.urgeLogs)if(!u.deletedAt)scrubUrgeLog(u,now);
  mealState.urgeOpen=false;mealState.urgeDraft=null;save();renderMealCard();renderRecallCard();renderMealHistory();renderActivityTimeline();toast('🗑 衝動の記録を削除しました');
}
function saveSessionAsTemplate(sessionId){
  const s=D.mealSessions.find(x=>x.id===sessionId&&!x.deletedAt);if(!s)return;
  if(D.mealTemplates.some(t=>!t.deletedAt&&t.name===s.label)){toast(`🍽 「${s.label}」は登録済みです`);return;}
  const now=Date.now();D.mealTemplates.push(normalizeMealTemplate({id:uid(),name:s.label,emoji:'🍽',items:cloneMealItems(s.items),
    effortLevel:s.effortLevel,builtin:false,useCount:0,lastUsedAt:0,createdAt:now,updatedAt:now}));
  save();renderMeal();renderMealTemplateManager();toast(`🍽 「${s.label}」をテンプレに保存しました`);
}
function addMealTemplate(){
  const input=document.getElementById('mealTplInput'),name=String(input&&input.value||'').trim().slice(0,60);
  if(!name){toast('食事テンプレ名を入力してね');return;}
  const now=Date.now(),t=normalizeMealTemplate({id:uid(),name,emoji:'🍽',createdAt:now,updatedAt:now});
  D.mealTemplates.push(t);if(input)input.value='';mealState.tplEditId=t.id;mealState.tplDraftItems=[];save();renderMealTemplateManager();toast('💾 食事テンプレを保存しました');
}
function openMealTemplateEditor(id){
  const t=D.mealTemplates.find(x=>x.id===id&&!x.deletedAt);if(!t)return;
  if(mealState.tplEditId===id){mealState.tplEditId=null;mealState.tplDraftItems=[];mealState.tplDraftMeta=null;}
  else{mealState.tplEditId=id;mealState.tplDraftItems=cloneMealItems(t.items);mealState.tplDraftMeta={name:t.name,emoji:t.emoji,effortLevel:t.effortLevel};}
  renderMealTemplateManager();
}
function captureMealTemplateDraft(){
  const editor=document.querySelector('.meal-template-editor');if(!editor)return;
  mealState.tplDraftMeta={name:editor.querySelector('.meal-edit-name').value,emoji:editor.querySelector('.meal-edit-emoji').value,effortLevel:editor.querySelector('.meal-edit-effort').value};
  mealState.tplDraftItems=[...editor.querySelectorAll('.meal-editor-item[data-existing="1"]')].map(row=>({name:row.querySelector('.meal-item-name').value,amount:row.querySelector('.meal-item-amount').value}));
}
function addMealTemplateItem(){
  const editor=document.querySelector('.meal-template-editor');if(!editor)return;
  const name=editor.querySelector('.meal-new-item-name').value.trim().slice(0,40),amount=editor.querySelector('.meal-new-item-amount').value.trim().slice(0,20);
  if(!name){toast('品目名を入力してね');return;}
  captureMealTemplateDraft();mealState.tplDraftItems.push({name,amount});renderMealTemplateManager();
}
function removeMealTemplateItem(index){captureMealTemplateDraft();mealState.tplDraftItems.splice(index,1);renderMealTemplateManager();}
function saveMealTemplate(id,patch){
  const t=D.mealTemplates.find(x=>x.id===id&&!x.deletedAt);if(!t)return;
  const now=Date.now();
  if(t.builtin){
    D.mealTemplates.push(normalizeMealTemplate(Object.assign({},t,patch,{id:uid(),builtin:false,useCount:0,lastUsedAt:0,createdAt:now,updatedAt:now,deletedAt:null})));
  }else Object.assign(t,patch,{updatedAt:now});
  mealState.tplEditId=null;mealState.tplDraftItems=[];mealState.tplDraftMeta=null;save();renderMealTemplateManager();renderMealStart();toast('💾 食事テンプレを保存しました');
}
function saveMealTemplateEditor(id){
  const editor=document.querySelector('.meal-template-editor');if(!editor)return;
  const name=editor.querySelector('.meal-edit-name').value.trim().slice(0,60);if(!name){toast('食事テンプレ名を入力してね');return;}
  const items=[...editor.querySelectorAll('.meal-editor-item[data-existing="1"]')].map(row=>normalizeMealItem({
    name:row.querySelector('.meal-item-name').value.trim(),amount:row.querySelector('.meal-item-amount').value.trim()
  })).filter(i=>i.name);
  saveMealTemplate(id,{name,emoji:editor.querySelector('.meal-edit-emoji').value.trim().slice(0,8)||'🍽',
    effortLevel:editor.querySelector('.meal-edit-effort').value,items});
}
function deleteMealTemplate(id){
  const t=D.mealTemplates.find(x=>x.id===id);if(!t)return;
  const now=Date.now();t.deletedAt=now;t.updatedAt=now;t.items=[];
  if(mealState.tplEditId===id){mealState.tplEditId=null;mealState.tplDraftItems=[];mealState.tplDraftMeta=null;}
  save();renderMealTemplateManager();renderMealStart();toast('🗑 テンプレを削除しました（過去の記録は残ります）');
}
function createPersonalMealTemplates(){
  const now=Date.now();
  const mk=(name,emoji,items,effort)=>({id:uid(),name,emoji,items,effortLevel:effort,builtin:false,useCount:0,lastUsedAt:0,createdAt:now,updatedAt:now,deletedAt:null});
  D.mealTemplates.push(
    mk('鶏胸肉＋主食＋ほうれん草','🍗',[{name:'鶏胸肉',amount:''},{name:'主食',amount:''},{name:'冷凍ほうれん草',amount:''}],'microwave'),
    mk('鶏胸肉＋めかぶ＋ゆで卵','🥚',[{name:'鶏胸肉',amount:''},{name:'めかぶ',amount:''},{name:'ゆで卵',amount:''}],'none')
  );
  save();renderMeal();toast('🍽 定番の食事を作りました');
}
function addFoodRule(){
  const input=document.getElementById('mealRuleInput'),text=String(input&&input.value||'').trim().slice(0,120);if(!text)return;
  const now=Date.now();D.foodRules.push(normalizeFoodRule({id:uid(),text,pinned:D.foodRules.filter(r=>!r.deletedAt&&r.pinned).length<2,createdAt:now,updatedAt:now}));
  mealState.ruleOpen=false;save();renderMealRules();
}
function deleteFoodRule(id){const r=D.foodRules.find(x=>x.id===id);if(!r)return;const now=Date.now();r.deletedAt=now;r.updatedAt=now;r.text='';save();renderMealRules();}
function toggleFoodRulePin(id){
  const r=D.foodRules.find(x=>x.id===id&&!x.deletedAt);if(!r)return;
  if(!r.pinned&&D.foodRules.filter(x=>!x.deletedAt&&x.pinned).length>=2){toast('自分ルールは2件まで表示できます');return;}
  r.pinned=!r.pinned;r.updatedAt=Date.now();save();renderMealRules();
}
function mealScaleHtml(current,handlerName){
  return `<div class="meal-scale-anchor"><span>少し</span><span>とても強い</span></div><div class="meal-scale" role="group" aria-label="もっと食べたい気持ちの強さ（5段階）">${Array.from({length:5},(_,i)=>i+1).map(v=>`<button type="button" aria-pressed="${current===v?'true':'false'}" data-v="${v}" data-action-click="actionCallback-9d7801c3" data-action-click-args="${actionArgs(handlerName,v)}">${v}</button>`).join('')}</div>`;
}
function quickUrgeHtml(){return `<div class="quick-urge"><div class="quick-urge-title"><span>⚡ 食べたい気持ちの強さ</span><span>1〜5（MAX 5）</span></div><div class="meal-scale" role="group" aria-label="食べたい気持ちの強さをすぐ記録">${[1,2,3,4,5].map(v=>`<button type="button" data-action-click="startUrgeWithStrength-b4747b26" data-action-click-args="${actionArgs(v)}">${v}</button>`).join('')}</div></div>`;}
function mealTagsHtml(target,selected){
  const chosen=Array.isArray(selected)?selected:[];
  return `<div class="meal-tags">${MEAL_TAGS.map(t=>`<button type="button" class="${chosen.includes(t.id)?'on':''}" data-action-click="toggleMealTag-b623ccd5" data-action-click-args="${actionArgs(target,t.id)}">${esc(t.label)}</button>`).join('')}</div>`;
}
function mealBeforeHtml(s){
  const b=s.before||{hunger:null,sleepiness:null,stress:null};
  return `<div class="meal-fold"><button class="meal-fold-head" type="button" data-action-click="renderMealCard-c7139b18">${mealState.beforeOpen?'▾':'▸'} 食前の状態を記録（任意）</button><div class="meal-fold-body ${mealState.beforeOpen?'open':''}"><p class="muted">いまの空腹は？</p>${mealScaleForBefore('hunger',b.hunger)}<button class="meal-fold-head" type="button" data-action-click="renderMealCard-132df70b">${mealState.beforeDetailOpen?'▾':'▸'} ＋詳しく（眠気・ストレス）</button>${mealState.beforeDetailOpen?`<p class="muted">眠気</p>${mealScaleForBefore('sleepiness',b.sleepiness)}<p class="muted" style="margin-top:6px">ストレス</p>${mealScaleForBefore('stress',b.stress)}`:''}</div></div>`;
}
function mealScaleForBefore(field,current){
  return `<div class="meal-scale" role="group" aria-label="${field==='hunger'?'空腹':field==='sleepiness'?'眠気':'ストレス'}の強さ">${Array.from({length:11},(_,v)=>`<button type="button" aria-pressed="${current===v?'true':'false'}" data-action-click="setMealBefore-96397696" data-action-click-args="${actionArgs(field,v)}">${v}</button>`).join('')}</div>`;
}
function mealConflictHtml(){
  return `<div><p style="font-weight:800">いま記録中の食事があります。</p><div class="meal-choice"><button class="btn btn-g" type="button" data-action-click="finishPreviousAndStart-35522bf6">先の食事を終える</button><button class="btn btn-c" type="button" data-action-click="continueMealSession-36272a7c">続ける</button></div></div>`;
}
function mealTimingHtml(){
  return `<div><p style="font-weight:800">食事はこれから？ もう食べてる？</p><div class="meal-choice"><button class="btn btn-g" type="button" data-action-click="finishStart-9856805d">🍽 これから食べる</button><button class="btn btn-g" type="button" data-action-click="finishStart-0263d5a1">🍚 もう食べてる</button></div><button class="text-link" type="button" data-action-click="cancelMealStart-2b68f0fb" style="margin-top:8px">やめる</button></div>`;
}
function mealAfterMealHtml(s){
  const a=s.afterMeal;
  if(!a||a.urge===null)return `<p style="font-weight:800;margin-top:8px">いま、もっと食べたい気持ちは？</p>${mealScaleHtml(a?a.urge:null,'setAfterMealUrge')}<button class="text-link" type="button" data-action-click="closeMealSession-6140a577" style="margin-top:8px">入力せず終える</button>`;
  const low=a.urge<=2;
  const choices=low?`<button class="btn btn-g" type="button" data-action-click="closeMealSession-6140a577">終える</button><button class="btn btn-g" type="button" data-action-click="startMealWait-448536dc" data-action-click-args="${actionArgs(D.mealPrefs.defaultWaitSec||300)}">それでも少し待つ</button>`:`<button class="btn btn-g" type="button" data-action-click="startMealWait-1be0a27b">⏳ 5分待つ</button><button class="btn btn-g" type="button" data-action-click="startMealWait-795c93c5">⏳ 10分待つ</button><button class="btn btn-g" type="button" data-action-click="closeMealSession-6140a577">いまは終える</button><button class="btn btn-g" type="button" data-action-click="chooseMealExtra-ddfd7c9f">🍚 追加で食べる</button>`;
  return `<p style="font-weight:800;margin-top:8px">いま、もっと食べたい気持ちは？</p>${mealScaleHtml(a.urge,'setAfterMealUrge')}<div class="meal-fold"><button class="meal-fold-head" type="button" data-action-click="renderMealCard-ee5edc3e">${mealState.tagOpen?'▾':'▸'} なぜそう感じたか（任意）</button><div class="meal-fold-body ${mealState.tagOpen?'open':''}"><p class="muted">思い当たるものがあれば（任意・複数可）</p>${mealTagsHtml('afterMeal',a.tags)}</div></div>${low?'<p class="muted" style="margin-top:8px">記録しました。おつかれさま。</p>':'<p class="muted" style="margin-top:8px">食事はここまで。<br>水かお茶を飲んで、5分後にもう一度きいてみますか？</p>'}<div class="meal-choice">${choices}</div><button class="text-link" type="button" data-action-click="startLocFlow-8c21d940" data-action-click-args="${actionArgs(s.id)}" style="margin-top:8px">🧭 止められない感じ（LOC）も記録</button>`;
}
function mealAfterWaitHtml(s){
  const a=s.afterWait,last=s.afterMeal&&s.afterMeal.urge;
  if(!a||a.urge===null)return `<p style="font-weight:800;margin-top:8px">いま、どのくらい食べたい？</p>${last!==null&&last!==undefined?`<p class="muted">さっきは ${last}</p>`:''}${mealScaleHtml(a?a.urge:null,'setAfterWaitUrge')}<button class="text-link" type="button" data-action-click="closeMealSession-6140a577" style="margin-top:8px">入力せず終える</button>`;
  const changeButtons=MEAL_CHANGES.map(c=>`<button class="btn btn-g" type="button" data-action-click="setMealChange-0cd7ecdb" data-action-click-args="${actionArgs(c.id)}">${c.emoji} ${c.label}</button>`).join('');
  const tags=`<div class="meal-fold"><button class="meal-fold-head" type="button" data-action-click="renderMealCard-ee5edc3e">${mealState.tagOpen?'▾':'▸'} なぜそう感じたか（任意）</button><div class="meal-fold-body ${mealState.tagOpen?'open':''}"><p class="muted">思い当たるものがあれば（任意・複数可）</p>${mealTagsHtml('afterWait',a.tags)}</div></div>`;
  if(!a.change)return `<p style="font-weight:800;margin-top:8px">いま、どのくらい食べたい？</p><p class="muted">さっきは ${last??'未入力'}</p>${mealScaleHtml(a.urge,'setAfterWaitUrge')}<div class="meal-choice">${changeButtons}</div>${tags}`;
  if(['eased','slightly'].includes(a.change))return `<p class="muted" style="margin-top:8px">記録しました。今回はこうだった、でOK。</p>${tags}<button class="btn btn-p btn-full btn-sm" type="button" data-action-click="closeMealSession-6140a577" style="margin-top:8px">終える</button>`;
  return `<p class="muted" style="margin-top:8px">10分たっても続くなら、身体が必要としているのかもしれません。<br>追加で食べる・次回の量を増やす、どちらも記録できます。</p>${tags}<div class="meal-choice"><button class="btn btn-g" type="button" data-action-click="chooseMealExtra-8ae13cf1">🍚 追加で食べる</button><button class="btn btn-g" type="button" data-action-click="recordMealIncrease-66b37bdb">📝 次回は増やす</button><button class="btn btn-g" type="button" data-action-click="startMealWait-1be0a27b">⏳ もう5分待つ</button><button class="btn btn-g" type="button" data-action-click="closeMealSession-6140a577">終える</button></div>`;
}
function mealStaleHtml(s){
  const hours=Math.max(6,Math.floor((Date.now()-(s.startedAt||Date.now()))/3600000));
  return `<p style="font-weight:800">${hours}時間前の食事がまだ記録の途中です。このまま記録を終えますか？</p><div class="meal-choice"><button class="btn btn-g" type="button" data-action-click="closeMealSession-6140a577">記録を終える</button><button class="btn btn-c" type="button" data-action-click="continueStaleMeal-63e2f42f">続きを入力する</button></div>`;
}
function continueStaleMeal(){
  const s=activeMealSession();if(!s)return;mealState.view=s.endedAt?'afterMeal':'eating';renderMealCard();renderMealActive();
}
function mealExtraHtml(s){
  const choices=['鶏胸肉','野菜','めかぶ','ゆで卵','主食','その他'],selected=(s.extra&&s.extra.items||[]).map(i=>i.name);
  return `<p style="font-weight:800;margin-top:8px">何を足した？（任意）</p><div class="meal-tags">${choices.map(x=>`<button type="button" class="${selected.includes(x)?'on':''}" data-action-click="addExtraItem-09493357" data-action-click-args="${actionArgs(x)}">${x}</button>`).join('')}</div><p class="muted" style="margin-top:8px">記録しました。次回の最初の量を見直す材料になります。</p><button class="btn btn-p btn-full btn-sm" type="button" data-action-click="closeMealSession-6140a577" style="margin-top:8px">記録して終える</button>`;
}
function mealJsArg(v){return JSON.stringify(String(v)).replace(/</g,'\\u003c').replace(/'/g,'\\u0027');}
function mealContextHtml(place,watching,handlerName){
  return `<div class="meal-tags"><button type="button" class="${place==='home'?'on':''}" data-action-click="actionCallback-bd355aca" data-action-click-args="${actionArgs(handlerName)}">🏠 家</button><button type="button" class="${place==='out'?'on':''}" data-action-click="actionCallback-bc604d51" data-action-click-args="${actionArgs(handlerName)}">🚪 外</button><button type="button" class="${watching===true?'on':''}" data-action-click="actionCallback-16267ea0" data-action-click-args="${actionArgs(handlerName)}">📺 見ながら</button><button type="button" class="${watching===false?'on':''}" data-action-click="actionCallback-c1d60dc4" data-action-click-args="${actionArgs(handlerName)}">なし</button></div>`;
}
function sortedFoodItems(){
  return D.foodItems.filter(f=>!f.deletedAt&&f.name).sort((a,b)=>(b.useCount||0)-(a.useCount||0)||(b.lastUsedAt||0)-(a.lastUsedAt||0));
}
function toggleFoodItemNow(id){
  const f=D.foodItems.find(x=>x.id===id&&!x.deletedAt&&x.name);if(!f)return;
  let s=activeMealSession();
  if(!s){
    const now=Date.now();
    s=normalizeMealSession({id:uid(),startedAt:now,updatedAt:now,status:'eating',label:'食事',templateId:null,
      items:[{name:f.name,amount:''}],effortLevel:'',startTiming:'during'});
    D.mealSessions.push(s);registerFoodItem(f.name);mealState.learnedItems=new Set([f.name]);
    mealState.activeId=s.id;mealState.view='eating';mealState.pendingStart=null;save();renderMeal();
    toast(`🍽 ${f.emoji} ${f.name}を食べてる、で開始しました`);return;
  }
  const index=s.items.findIndex(item=>item.name===f.name);
  if(index>=0){
    s.items.splice(index,1);
    if(mealState.learnedItems.has(f.name)){
      f.useCount=Math.max(0,(Number(f.useCount)||0)-1);mealState.learnedItems.delete(f.name);f.updatedAt=Date.now();
    }
    touchMeal(s);renderMealFoodCard();renderMealCard();renderMealActive();toast(`− ${f.emoji} ${f.name}を外しました`);return;
  }
  s.items.push(normalizeMealItem({name:f.name,amount:''}));registerFoodItem(f.name);mealState.learnedItems.add(f.name);
  touchMeal(s);renderMealFoodCard();renderMealCard();renderMealActive();toast(`＋ ${f.emoji} ${f.name}を追加しました`);
}
function toggleFoodQuickAdd(){mealState.foodQuickAddOpen=!mealState.foodQuickAddOpen;renderMealFoodCard();}
function addFoodItemQuick(){
  const nameInput=document.getElementById('mealFoodNameInput'),emojiInput=document.getElementById('mealFoodEmojiInput');
  const name=String(nameInput&&nameInput.value||'').trim().slice(0,40),emoji=String(emojiInput&&emojiInput.value||'🥨').trim().slice(0,8)||'🥨';
  if(!name){toast('食べるものの名前を入力してね');return;}
  const existing=D.foodItems.find(x=>!x.deletedAt&&x.name===name);
  if(existing){
    mealState.foodQuickAddOpen=false;
    const s=activeMealSession();
    if(s&&s.items.some(item=>item.name===existing.name)){renderMealFoodCard();toast('すでにこの食事で選択されています');return;}
    toggleFoodItemNow(existing.id);return;
  }
  const now=Date.now(),f=normalizeFoodItem({name,emoji,createdAt:now,updatedAt:now});D.foodItems.push(f);
  mealState.foodQuickAddOpen=false;save();renderFoodItemManager();toggleFoodItemNow(f.id);
}
function renderMealFoodCard(){
  const el=document.getElementById('mealFoodCard');if(!el)return;
  const s=activeMealSession(),selected=new Set((s&&s.items||[]).map(item=>item.name));
  const items=sortedFoodItems().sort((a,b)=>(selected.has(b.name)?1:0)-(selected.has(a.name)?1:0)||(b.useCount||0)-(a.useCount||0)||(b.lastUsedAt||0)-(a.lastUsedAt||0)).slice(0,12);
  const chips=items.map(f=>`<button class="meal-food-btn ${selected.has(f.name)?'on':''}" type="button" aria-pressed="${selected.has(f.name)}" data-action-click="toggleFoodItemNow-b912d7ef" data-action-click-args="${actionArgs(f.id)}">${esc(f.emoji)} ${esc(f.name)}</button>`).join('');
  const selectedText=selected.size?`<p class="meal-food-selected">選択中：${esc([...selected].join('・'))}</p>`:'';
  const addForm=mealState.foodQuickAddOpen?`<div class="meal-food-add"><input type="text" id="mealFoodEmojiInput" maxlength="8" value="🥨" aria-label="絵文字"><input type="text" id="mealFoodNameInput" maxlength="40" placeholder="例：白米" data-action-keydown="submitShortcut-cda7b4a4"><button class="btn btn-c btn-sm" type="button" data-action-click="addFoodItemQuick-5042fb6d">追加＆選択</button></div>`:'';
  el.innerHTML=`<div class="meal-food-head"><strong>🥨 いま何食べてる？</strong><button class="text-link" type="button" data-action-click="openManage-de55a3c4">管理・編集 →</button></div><p class="meal-food-help">${s?'タップで、この食事の内容を追加・解除できます。':'ボタンを押すと「食べてる」で記録を開始します。'}</p><div class="meal-food-list">${chips}<button class="meal-food-btn add" type="button" data-action-click="toggleFoodQuickAdd-e56571e8">${mealState.foodQuickAddOpen?'− 閉じる':'＋ 追加'}</button></div>${!items.length&&!mealState.foodQuickAddOpen?'<p class="muted" style="margin-top:7px">まずは、よく食べるものを追加してみよう。</p>':''}${addForm}${selectedText}`;
}
function cascadeButtonHtml(s){return `<button class="btn btn-g btn-full btn-sm" type="button" data-action-click="startCascadeUrge-b99fbb49" data-action-click-args="${actionArgs(s.id)}" style="margin-top:8px">🌊 また食べたくなった</button>`;}
function urgeItemChoicesHtml(){
  const draft=mealState.urgeDraft||{};
  const items=D.foodItems.filter(f=>!f.deletedAt&&f.name).sort((a,b)=>(b.useCount||0)-(a.useCount||0)||(b.lastUsedAt||0)-(a.lastUsedAt||0)).slice(0,6);
  return `<p style="font-weight:800;margin-top:8px">何を食べた？</p><div class="meal-tags">${items.map(f=>`<button type="button" data-action-click="addUrgeItem-0f546805" data-action-click-args="${actionArgs(f.name)}">${esc(f.emoji)} ${esc(f.name)}</button>`).join('')}<button type="button" data-action-click="showUrgeItemInput-406991e2">＋自由入力</button></div>${draft.itemInputOpen?'<div class="meal-inline"><input id="urgeItemInput" type="text" maxlength="40" placeholder="例：せんべい" data-action-keydown="submitShortcut-18b729fe"><button class="btn btn-c btn-sm" type="button" data-action-click="addUrgeItemFromInput-710fb746">記録</button></div>':''}<button class="text-link" type="button" data-action-click="closeUrgeFlow-72d56ea7" style="margin-top:8px">やめる</button>`;
}
function urgeFlowHtml(){
  const d=mealState.urgeDraft||{};
  if(d.mode==='items')return urgeItemChoicesHtml();
  if(d.mode==='settlers')return `<p style="font-weight:800">何が効いた？（任意）</p><div class="meal-tags">${URGE_SETTLERS.map(x=>`<button type="button" data-action-click="addUrgeSettler-7d2453b4" data-action-click-args="${actionArgs(x.id)}">${esc(x.label)}</button>`).join('')}</div><button class="text-link" type="button" data-action-click="addUrgeSettler-6ba447ab" style="margin-top:8px">選ばず記録</button>`;
  if(d.mode==='outcome')return `<p style="font-weight:800">このあとはどうする？</p>${urgeRecallHtml(d.strength,Date.now(),2,d.targetId,true)}${mealContextHtml(d.place,d.watching,'setUrgeContext')}<div class="meal-choice"><button class="btn btn-g" type="button" data-action-click="urgeToMeal-3fc417b3">🍽 食事にする</button><button class="btn btn-g" type="button" data-action-click="beginUrgeItems-0d2c3ceb">🥨 つまんだ</button><button class="btn btn-g" type="button" data-action-click="commitUrge-6dad38cd">👀 様子を見る</button></div><button class="text-link" type="button" data-action-click="closeUrgeFlow-72d56ea7" style="margin-top:8px">やめる</button>`;
  return `<p style="font-weight:800">いま、食べたい気持ちは？</p>${mealScaleHtml(d.strength,'setUrgeStrength')}<button class="text-link" type="button" data-action-click="closeUrgeFlow-72d56ea7" style="margin-top:8px">やめる</button>`;
}

function locOnsetLabel(id){const x=LOC_ONSETS.find(v=>v.id===id);return x?x.label:'未入力';}
function locTriggerLabel(id){const x=LOC_TRIGGERS.find(v=>v.id===id);return x?x.label:id;}
function locRecentMeal(){
  const active=activeMealSession();if(active)return active;
  const recent=latestClosedMeal();return recent&&Date.now()-(recent.endedAt||recent.updatedAt||0)<=MEAL_CASCADE_WINDOW_MS?recent:null;
}
function locMealFood(s){
  if(!s)return '';
  const items=mealItemsLabel(s.items);return [s.label&&s.label!=='食事'?s.label:'',items].filter(Boolean).join('：').slice(0,100);
}
function startLocFlow(sessionId=null){
  const s=sessionId?D.mealSessions.find(x=>x.id===sessionId&&!x.deletedAt):locRecentMeal(),before=s&&s.before;
  mealState.locOpen=true;mealState.locDetailOpen=false;
  mealState.locDraft={mealSessionId:s?s.id:null,strength:null,onset:null,hunger:before?before.hunger:null,
    scarcityFear:null,secureMore:null,endingDistress:null,distress:null,restriction:null,features:[],triggers:[],
    place:s&&s.place!==null?s.place:(D.mealPrefs.lastPlace??null),alone:null,food:locMealFood(s),note:''};
  renderLocCard();showScreen('scr-meal');
  requestAnimationFrame(()=>document.getElementById('locCard').scrollIntoView({behavior:'smooth',block:'start'}));
}
function closeLocFlow(){mealState.locOpen=false;mealState.locDraft=null;renderLocCard();}
function setLocStrength(v){if(!mealState.locDraft)return;mealState.locDraft.strength=mealScore(Number(v));renderLocCard();}
function setLocOnset(id){if(!mealState.locDraft||!LOC_ONSETS.some(x=>x.id===id))return;mealState.locDraft.onset=id;renderLocCard();}
function setLocContext(field,value){
  const d=mealState.locDraft;if(!d)return;
  if(field==='place'&&['home','out'].includes(value))d.place=value;
  else if(field==='alone'&&typeof value==='boolean')d.alone=value;else return;renderLocCard();
}
function setLocRange(field,value,output){
  const d=mealState.locDraft;if(!d||!['hunger','scarcityFear','secureMore','endingDistress','distress','restriction'].includes(field))return;
  d[field]=mealScore(Number(value));if(output)output.textContent=String(d[field]);
}
function setLocText(field,value){const d=mealState.locDraft;if(!d||!['food','note'].includes(field))return;d[field]=String(value||'').slice(0,field==='food'?100:280);}
function toggleLocArray(field,id){
  const d=mealState.locDraft,options=field==='features'?LOC_FEATURES:field==='triggers'?LOC_TRIGGERS:null;if(!d||!options||!options.some(x=>x.id===id))return;
  d[field]=d[field].includes(id)?d[field].filter(x=>x!==id):[...d[field],id];renderLocCard();
}
function locStrengthScale(current){
  return `<div class="meal-scale-anchor"><span>制御喪失なし</span><span>完全に止められない</span></div><div class="meal-scale" role="group" aria-label="制御喪失感の強さ">${Array.from({length:11},(_,v)=>`<button type="button" aria-pressed="${current===v?'true':'false'}" data-action-click="setLocStrength-496cfd75" data-action-click-args="${actionArgs(v)}">${v}</button>`).join('')}</div>`;
}
function locChipHtml(items,selected,handler){
  const chosen=Array.isArray(selected)?selected:[];
  return `<div class="meal-tags">${items.map(x=>`<button type="button" class="${chosen.includes(x.id)?'on':''}" aria-pressed="${chosen.includes(x.id)?'true':'false'}" data-action-click="update-8c67e0e0" data-action-click-args="${actionArgs(x.id,handler)}">${esc(x.label)}</button>`).join('')}</div>`;
}
function locRangeHtml(label,field,value){
  const shown=value===null?'—':value,slider=value===null?0:value;
  return `<label class="loc-range-row"><span>${esc(label)}</span><input type="range" min="0" max="10" step="1" value="${slider}" aria-label="${esc(label)}" data-action-input="setLocRange-2951e214" data-action-input-args="${actionArgs(field)}"><output>${shown}</output></label>`;
}
function commitLoc(){
  const d=mealState.locDraft;if(!d)return;if(d.strength===null){toast('制御喪失感の強さを選んでね');return;}
  const now=Date.now(),log=normalizeLocLog(Object.assign({},d,{id:uid(),at:now,updatedAt:now,deletedAt:null}));
  D.locLogs.unshift(log);mealState.locOpen=false;mealState.locDraft=null;save();renderLocCard();renderActivityTimeline();toast('🧭 LOCを記録しました');
}
function scrubLocLog(log,now){log.deletedAt=now;log.updatedAt=now;log.features=[];log.triggers=[];log.food='';log.note='';}
function deleteLocLog(id){const log=D.locLogs.find(x=>x.id===id);if(!log)return;scrubLocLog(log,Date.now());save();renderLocCard();renderActivityTimeline();toast('🗑 LOC記録を削除しました');}
function deleteAllLocLogs(){const now=Date.now();for(const log of D.locLogs)if(!log.deletedAt)scrubLocLog(log,now);mealState.locOpen=false;mealState.locDraft=null;save();renderLocCard();renderActivityTimeline();toast('🗑 LOC記録を削除しました');}
function locAverage(list,field='strength'){
  const values=list.map(x=>x[field]).filter(Number.isFinite);return values.length?values.reduce((a,b)=>a+b,0)/values.length:null;
}
function locTop(list,getter){
  const count=new Map();for(const item of list){const values=getter(item);for(const v of (Array.isArray(values)?values:[values]))if(v)count.set(v,(count.get(v)||0)+1);}
  return [...count.entries()].sort((a,b)=>b[1]-a[1])[0]||null;
}
function locAnalysisHtml(){
  const cutoff=Date.now()-28*24*60*60*1000,list=D.locLogs.filter(x=>!x.deletedAt&&x.at>=cutoff),avg=locAverage(list),strong=list.filter(x=>Number.isFinite(x.strength)&&x.strength>=7).length;
  const stats=`<div class="loc-stats"><div class="loc-stat"><b>${list.length}</b><span>28日間の記録</span></div><div class="loc-stat"><b>${avg===null?'—':avg.toFixed(1)}</b><span>平均LOC感</span></div><div class="loc-stat"><b>${strong}</b><span>7以上の回数</span></div></div>`;
  if(!list.length)return stats+'<p class="muted" style="margin-top:7px">まず1回。量の多さではなく「止め方を選べなかった感じ」を記録します。</p>';
  const onset=locTop(list,x=>x.onset),trigger=locTop(list,x=>x.triggers),home=list.filter(x=>x.place==='home'),rice=list.filter(x=>/(米|ごはん|ご飯|ライス)/i.test(x.food||''));
  const insights=[];
  if(onset)insights.push(`よく始まる時点：${locOnsetLabel(onset[0])}（${onset[1]}/${list.length}件）`);
  if(trigger)insights.push(`多い手がかり：${locTriggerLabel(trigger[0])}（${trigger[1]}件）`);
  const homeAvg=locAverage(home),riceAvg=locAverage(rice);
  if(home.length)insights.push(`家での記録：${home.length}/${list.length}件${home.length>=2&&homeAvg!==null?`・平均 ${homeAvg.toFixed(1)}`:''}`);
  if(rice.length)insights.push(`米・ごはんを含む記録：${rice.length}/${list.length}件${rice.length>=2&&riceAvg!==null?`・平均 ${riceAvg.toFixed(1)}`:''}`);
  if(list.length<3)insights.push('3件ほどたまると、繰り返す時点や手がかりが見えやすくなります');
  return stats+`<div class="loc-insights">${insights.map(x=>`<div>🔎 ${esc(x)}</div>`).join('')}</div><p class="muted" style="margin-top:5px">これは関連の手がかりで、原因や診断の判定ではありません。</p>`;
}
function locInfoHtml(){
  return `<div class="loc-definition"><b>LOC = Loss of Control Eating</b><br>食べた量にかかわらず、「始めたら止め方を選べない」「予定した所で区切れない」「食べ物に引っぱられる」という主観的な制御喪失が中心。単なる食べすぎとは別の手がかりです。</div><div class="loc-grounding"><b>思い出すこと</b><br>米はなくならない。追加は禁止されていない。<br>一杯目の終了と、食事全体の終了は別。<br>成功は一膳で止めることではなく、自動的なおかわりの前に一度だけ選べたこと。</div><p class="muted" style="margin-top:7px">記録は自分を責めたり、米を禁止・削減するためのものではありません。繰り返す、苦痛が強い、隠れて食べる、埋め合わせ行動がある場合は、摂食障害に詳しい医療者へ記録を見せて相談を。これは診断ツールではありません。</p><p class="muted" style="margin-top:5px"><a href="https://pmc.ncbi.nlm.nih.gov/articles/PMC10084033/" target="_blank" rel="noopener">LOCの研究レビュー</a>・<a href="https://www.nice.org.uk/guidance/ng69/chapter/recommendations" target="_blank" rel="noopener">NICEガイドライン</a></p>`;
}
function locFormHtml(){
  const d=mealState.locDraft||{};
  const onset=locChipHtml(LOC_ONSETS,d.onset?[d.onset]:[],'setLocOnset');
  const context=`<div class="meal-tags"><button type="button" class="${d.place==='home'?'on':''}" data-action-click="setLocContext-c108ec39">🏠 家</button><button type="button" class="${d.place==='out'?'on':''}" data-action-click="setLocContext-c00a7201">🚪 外</button><button type="button" class="${d.alone===true?'on':''}" data-action-click="setLocContext-bb6b3cb5">👤 一人</button><button type="button" class="${d.alone===false?'on':''}" data-action-click="setLocContext-ec4803e5">👥 誰かと</button></div>`;
  const detail=mealState.locDetailOpen?`<div class="loc-section"><p class="loc-question">その時の状態（任意・0〜10）</p>${locRangeHtml('食べる前の空腹','hunger',d.hunger)}${locRangeHtml('次まで持たない不安','scarcityFear',d.scarcityFear)}${locRangeHtml('もっと確保したい感じ','secureMore',d.secureMore)}${locRangeHtml('食事終了のつらさ','endingDistress',d.endingDistress)}${locRangeHtml('この出来事の苦痛','distress',d.distress)}${locRangeHtml('最近の制限感','restriction',d.restriction)}<p class="loc-question" style="margin-top:9px">起きていたこと（複数可）</p>${locChipHtml(LOC_FEATURES,d.features,'toggleLocFeature')}<div class="field" style="margin-top:9px"><label>食べていたもの</label><input type="text" maxlength="100" value="${esc(d.food||'')}" placeholder="例：白米、鶏肉" data-action-input="setLocText-e504bc7b"></div><div class="field"><label>メモ</label><textarea rows="2" maxlength="280" placeholder="終わり際に焦った、など" data-action-input="setLocText-987580a5">${esc(d.note||'')}</textarea></div></div>`:'';
  return `<div class="loc-section"><p class="loc-question">止められない・選べない感じは？（必須）</p>${locStrengthScale(d.strength)}<p class="loc-question" style="margin-top:9px">どの時点で始まった？（任意）</p>${onset}<p class="loc-question" style="margin-top:9px">場所・人（任意）</p>${context}<p class="loc-question" style="margin-top:9px">手がかり（複数可・任意）</p>${locChipHtml(LOC_TRIGGERS,d.triggers,'toggleLocTrigger')}<button class="meal-fold-head" type="button" data-action-click="renderLocCard-b76c264e" style="margin-top:8px">${mealState.locDetailOpen?'▾':'▸'} ＋詳しく記録</button>${detail}<div class="loc-form-actions"><button class="btn btn-p" type="button" data-action-click="commitLoc-cb8f1669">🧭 記録する</button><button class="btn btn-g" type="button" data-action-click="closeLocFlow-2ea5ae41">やめる</button></div></div>`;
}
function toggleLocFeature(id){toggleLocArray('features',id);}
function toggleLocTrigger(id){toggleLocArray('triggers',id);}
function locHistoryHtml(){
  const list=D.locLogs.filter(x=>!x.deletedAt).sort((a,b)=>(b.at||0)-(a.at||0)).slice(0,3);if(!list.length)return '';
  return `<div class="loc-history"><p class="urge-recall-head">最近のLOC記録</p>${list.map(log=>{const d=new Date(log.at),meta=[locOnsetLabel(log.onset),log.food].filter(x=>x&&x!=='未入力').join('・');return `<div class="loc-history-row"><div class="loc-history-main"><b>${d.getMonth()+1}/${d.getDate()} ${hhmm(log.at)}　LOC ${log.strength===null?'—':log.strength}</b><span class="muted">${esc(meta||'詳細なし')}</span></div><button class="btn btn-g btn-sm" type="button" data-action-click="twoTap-6affe69f" data-action-click-args="${actionArgs(log.id)}">✕</button></div>`;}).join('')}</div>`;
}
function renderLocCard(){
  const el=document.getElementById('locCard');if(!el)return;
  el.innerHTML=`<div class="loc-head"><strong>🧭 LOCメモ</strong><button class="btn btn-c btn-sm" type="button" data-action-click="startLocFlow-3069c1af">＋ いま記録</button></div><p class="muted" style="margin-top:5px">量ではなく「止め方を選べなかった感じ」を残す</p>${mealState.locOpen?locFormHtml():locAnalysisHtml()}<button class="meal-fold-head" type="button" data-action-click="renderLocCard-27ea1828" style="margin-top:8px">${mealState.locInfoOpen?'▾':'▸'} LOCとは？・思い出すこと</button>${mealState.locInfoOpen?locInfoHtml():''}${!mealState.locOpen?locHistoryHtml():''}`;
}
function openUrgeHtml(u){
  return `<div class="urge-row"><p style="font-weight:800">さっきの衝動${u.strength===null?'':`(${u.strength})`}はどうなった？</p><div class="meal-choice"><button class="btn btn-g" type="button" data-action-click="resolveOpenUrge-ee6ef92e">😌 収まった</button><button class="btn btn-g" type="button" data-action-click="resolveOpenUrge-b7365aac">🥨 食べた</button><button class="btn btn-g" type="button" data-action-click="resolveOpenUrge-baa01750">まだ続いてる</button></div></div>`;
}
function wakePromptHtml(){
  const hour=new Date().getHours();
  return hour>=4&&hour<14&&!todayWake()?'<div class="meal-card-row" style="margin-bottom:8px"><button class="btn btn-g btn-full btn-sm" type="button" data-action-click="recordWake-d3c6fd12">☀️ 起きた時間を記録</button></div>':'';
}
function mealEatingHtml(s){
  const min=Math.max(0,Math.floor((Date.now()-(s.startedAt||Date.now()))/60000));
  return `<div class="meal-card-row"><div class="meal-grow"><strong>🍽 食事中 ・ ${min}分経過</strong><div class="muted">${esc(s.label)}</div></div></div>${mealContextHtml(s.place,s.watching,'setMealContext')}<div class="meal-choice"><button class="btn btn-p" type="button" data-action-click="endMealEating-4dd8684e">🍽 食べ終わった</button><button class="btn btn-g" type="button" data-action-click="startLocFlow-8c21d940" data-action-click-args="${actionArgs(s.id)}">🧭 LOCを記録</button></div>${mealBeforeHtml(s)}${s.templateId===null?`<button class="btn btn-g btn-sm" type="button" data-action-click="saveSessionAsTemplate-19d3171c" data-action-click-args="${actionArgs(s.id)}" style="margin-top:7px">＋テンプレに保存</button>`:''}`;
}
function renderMealCard(){
  const el=document.getElementById('mealCard');if(!el)return;
  const prefix=wakePromptHtml(),show=html=>{el.innerHTML=prefix+html;};
  expireOldOpenUrges();
  if(mealState.urgeOpen){show(urgeFlowHtml());return;}
  const s=syncMealViewFromData();
  if(mealState.view==='conflict'){show(mealConflictHtml());return;}
  if(mealState.view==='timing'){show(mealTimingHtml());return;}
  if(!s){
    const last=latestClosedMeal(),open=openUrge(),cascade=recentCascadeSession();
    const freeButton='<button class="text-link" type="button" data-action-click="renderMealCard-f278bd00">✏️ 内容を入力</button>';
    const freeInput=mealState.freeOpen?'<div class="meal-inline"><input type="text" id="mealFreeInput" maxlength="60" placeholder="何を食べる？（例：コンビニ弁当）" data-action-keydown="submitShortcut-52809a0e"><button class="btn btn-c btn-sm" type="button" data-action-click="startFreeMealFromInput-04c9c966">はじめる</button></div>':'';
    const lastButton=last?'<button class="text-link" type="button" data-action-click="requestMealStart-c4dfb7e6">↻ 前回と同じ内容</button>':'';
    show(`<div class="meal-card-idle"><strong>🍽 食事</strong></div>${quickUrgeHtml()}<div class="meal-choice meal-quick-start"><button class="btn btn-c" type="button" data-action-click="requestQuickMealStart-c1200635">🍽 これから食べる</button><button class="btn btn-c" type="button" data-action-click="requestQuickMealStart-b9fa4ce4">🍚 食べてる</button></div><div class="meal-idle-tools">${lastButton}${freeButton}</div>${freeInput}${open?openUrgeHtml(open):''}${cascade?cascadeButtonHtml(cascade):''}`);return;
  }
  if(mealState.view==='eating')show(mealEatingHtml(s));
  else if(mealState.view==='afterMeal')show(mealAfterMealHtml(s)+cascadeButtonHtml(s));
  else if(mealState.view==='waiting'){
    const ms=mealWaitRemainMs(),done=ms<=0;
    show(`<div class="meal-card-row"><div class="meal-grow"><strong>${done?'⏳ 待機時間は終わっています':`⏳ あと ${mealWaitTime(ms)}`}</strong><div class="muted">${esc(s.label)}</div></div><button class="btn btn-c" type="button" data-action-click="showScreen-c6e20fe2">食事サポートを開く</button></div>`);
  }
  else if(mealState.view==='afterWait')show(mealAfterWaitHtml(s)+cascadeButtonHtml(s));
  else if(mealState.view==='extra')show(mealExtraHtml(s));
  else if(mealState.view==='stale')show(mealStaleHtml(s));
  else show(`<div class="meal-card-row"><div class="meal-grow"><strong>🍽 ${esc(s.label)}</strong><div class="muted">記録を続けられます</div></div><button class="btn btn-c" type="button" data-action-click="showScreen-c6e20fe2">開く</button></div>`);
}
function activeMealSafetyLog(){
  return D.mealSafetyLogs.filter(log=>!log.deletedAt&&log.status!=='closed').sort((a,b)=>(b.updatedAt||b.startedAt||0)-(a.updatedAt||a.startedAt||0))[0]||null;
}
function stopMealSafetyTimer(){
  if(mealState.safetyTimer!==null)clearInterval(mealState.safetyTimer);
  mealState.safetyTimer=null;
}
function mealSafetyRemainMs(log=activeMealSafetyLog()){return log?Math.max(0,(log.endsAt||0)-Date.now()):0;}
function startMealSafetyDraft(){
  if(activeMealSafetyLog()){renderMealSafetyCard();return;}
  mealState.safetyView='rating';mealState.safetyFear=null;mealState.safetyDoneId=null;renderMealSafetyCard();
}
function setMealSafetyFear(v){
  mealState.safetyFear=urgeScore(v);mealState.safetyView='ready';renderMealSafetyCard();
}
function cancelMealSafetyDraft(){mealState.safetyView='idle';mealState.safetyFear=null;renderMealSafetyCard();}
function beginMealSafetyWait(){
  const fear=urgeScore(mealState.safetyFear);if(fear===null)return;
  const now=Date.now(),old=activeMealSafetyLog();
  if(old){old.status='closed';old.outcome='stopped';old.completedAt=now;old.updatedAt=now;}
  const log=normalizeMealSafetyLog({id:uid(),startedAt:now,endsAt:now+MEAL_SAFETY_WAIT_MS,updatedAt:now,beforeFear:fear,status:'waiting'});
  D.mealSafetyLogs.push(log);mealState.safetyView='waiting';mealState.safetyFear=null;mealState.safetyFinishedId=null;mealState.safetyDoneId=null;
  save();startMealSafetyTimer();renderMealSafetyCard();toast('🫶 10分の安心練習をはじめました');
}
function recordMealSafetyWithoutWait(outcome){
  const fear=urgeScore(mealState.safetyFear),now=Date.now();if(fear===null)return;
  const log=normalizeMealSafetyLog({id:uid(),startedAt:now,endsAt:now,completedAt:now,updatedAt:now,beforeFear:fear,status:'closed',outcome});
  D.mealSafetyLogs.push(log);mealState.safetyView='done';mealState.safetyFear=null;mealState.safetyDoneId=log.id;
  save();renderMealSafetyCard();renderActivityTimeline();
}
function startMealSafetyTimer(){
  stopMealSafetyTimer();mealSafetyTick();
  if(activeMealSafetyLog()&&mealSafetyRemainMs()>0)mealState.safetyTimer=setInterval(mealSafetyTick,1000);
}
function mealSafetyTick(){
  const log=activeMealSafetyLog();if(!log){stopMealSafetyTimer();renderMealSafetyCard();return;}
  const remain=mealSafetyRemainMs(log);renderMealSafetyCard();
  if(remain>0)return;
  stopMealSafetyTimer();
  if(log.status!=='check'){
    log.status='check';log.updatedAt=Date.now();save();
    if(mealState.safetyFinishedId!==log.id){
      mealState.safetyFinishedId=log.id;toast('🫶 10分たちました');
      if(D.mealPrefs.speakOnWaitEnd&&!(run&&!run.paused))speak('10分たちました。今はどうですか。必要なら追加して大丈夫です。');
    }
  }
  renderMealSafetyCard();
}
function finishMealSafety(outcome){
  const allowed=['okay','somewhat','scared','added','stopped'];if(!allowed.includes(outcome))return;
  const log=activeMealSafetyLog();if(!log)return;
  const now=Date.now();stopMealSafetyTimer();log.status='closed';log.outcome=outcome;log.completedAt=now;log.updatedAt=now;
  mealState.safetyView='done';mealState.safetyDoneId=log.id;mealState.safetyFinishedId=null;save();renderMealSafetyCard();renderActivityTimeline();
}
function closeMealSafetyDone(){mealState.safetyView='idle';mealState.safetyDoneId=null;renderMealSafetyCard();}
function mealSafetyOutcomeLabel(outcome){
  return {okay:'大丈夫だった',somewhat:'少し大丈夫',scared:'まだ怖い',added:'追加した',stopped:'中止した'}[outcome]||'記録した';
}
function mealSafetyScaleHtml(){
  return `<div class="meal-scale-anchor"><span>少し</span><span>とても強い</span></div><div class="meal-scale" role="group" aria-label="足りない怖さの強さ（5段階）">${[1,2,3,4,5].map(v=>`<button type="button" aria-pressed="${mealState.safetyFear===v?'true':'false'}" data-action-click="setMealSafetyFear-f374d345" data-action-click-args="${actionArgs(v)}">${v}</button>`).join('')}</div>`;
}
function mealSafetyResultHtml(){
  return `<div class="meal-safety-result"><button class="btn btn-g" type="button" data-action-click="finishMealSafety-32f81419">😌 大丈夫だった</button><button class="btn btn-g" type="button" data-action-click="finishMealSafety-39cab14c">🙂 少し大丈夫</button><button class="btn btn-g" type="button" data-action-click="finishMealSafety-8bfe8c44">😣 まだ怖い</button><button class="btn btn-g" type="button" data-action-click="finishMealSafety-4d05ab13">🍚 追加する</button></div>`;
}
function renderMealSafetyCard(){
  const el=document.getElementById('mealSafetyCard');if(!el)return;
  const done=mealState.safetyDoneId?D.mealSafetyLogs.find(log=>log.id===mealState.safetyDoneId&&!log.deletedAt):null;
  if(done){
    const message=done.outcome==='added'?'必要に応じて追加できた。これも成功です。':done.outcome==='scared'?'怖いままでも記録できた。必要なら追加して大丈夫です。':done.outcome==='stopped'?'今日はやめる選択ができました。':'怖くても、自分を見捨てず確かめられました。';
    el.innerHTML=`<div class="meal-safety-head"><strong>🫶 ${esc(mealSafetyOutcomeLabel(done.outcome))}</strong></div><div class="meal-safety-message">${esc(message)}</div><button class="btn btn-p btn-full btn-sm" type="button" data-action-click="closeMealSafetyDone-2cdd9638" style="margin-top:8px">完了</button>`;return;
  }
  const active=activeMealSafetyLog();
  if(active){
    const remain=mealSafetyRemainMs(active),checking=active.status==='check'||remain<=0;
    if(checking){
      el.innerHTML=`<div class="meal-safety-head"><strong>🫶 10分たちました</strong></div><div class="meal-safety-message">今はどう？　必要なら追加してOK。追加も成功です。</div>${mealSafetyResultHtml()}<button class="text-link" type="button" data-action-click="finishMealSafety-d0f3f82d" style="margin-top:7px">今日はやめる</button>`;return;
    }
    el.innerHTML=`<div class="meal-safety-head"><strong>🫶 安心を確かめ中</strong><span class="muted">最初 ${active.beforeFear}/5</span></div><div class="meal-safety-timer">${mealWaitTime(remain)}</div><div class="meal-safety-message">追加は禁止されていない。必要なら、いつでも食べて大丈夫。</div><div class="meal-safety-result"><button class="btn btn-g" type="button" data-action-click="finishMealSafety-32f81419">😌 もう大丈夫</button><button class="btn btn-g" type="button" data-action-click="finishMealSafety-39cab14c">🙂 少し大丈夫</button><button class="btn btn-g" type="button" data-action-click="finishMealSafety-4d05ab13">🍚 追加する</button><button class="btn btn-g" type="button" data-action-click="finishMealSafety-d0f3f82d">今日はやめる</button></div>`;return;
  }
  if(mealState.safetyView==='rating'){
    el.innerHTML=`<div class="meal-safety-head"><strong>🫶 今の怖さは？</strong></div>${mealSafetyScaleHtml()}<button class="text-link" type="button" data-action-click="cancelMealSafetyDraft-2005bcc9" style="margin-top:7px">やめる</button>`;return;
  }
  if(mealState.safetyView==='ready'){
    el.innerHTML=`<div class="meal-safety-head"><strong>🫶 怖さ ${mealState.safetyFear}/5</strong></div><div class="meal-safety-message">食べる量を減らす練習ではありません。<br>追加は禁止されていない。10分だけ確かめます。</div><div class="meal-safety-result"><button class="btn btn-c" type="button" data-action-click="beginMealSafetyWait-faba8805">⏳ 10分始める</button><button class="btn btn-g" type="button" data-action-click="recordMealSafetyWithoutWait-b91ca7e5">🍚 いま追加する</button></div><button class="text-link" type="button" data-action-click="cancelMealSafetyDraft-2005bcc9" style="margin-top:7px">やめる</button>`;return;
  }
  const completed=D.mealSafetyLogs.filter(log=>!log.deletedAt&&log.status==='closed'),okay=completed.filter(log=>['okay','somewhat'].includes(log.outcome)).length;
  el.innerHTML=`<div class="meal-safety-head"><strong>🫶 足りない怖さの練習</strong>${completed.length?`<span class="muted">大丈夫 ${okay}回</span>`:''}</div><p class="meal-safety-help">「足りない・かわいそう・怖い」が来たら。量は減らさず、必要なら追加OK。</p><button class="btn btn-c btn-full btn-sm" type="button" data-action-click="startMealSafetyDraft-fc6ac2dd" style="margin-top:7px">怖い・足りないと感じた</button>`;
}
function restoreMealSafetyState(){
  stopMealSafetyTimer();mealState.safetyFinishedId=null;mealState.safetyDoneId=null;mealState.safetyView='idle';mealState.safetyFear=null;
  const log=activeMealSafetyLog();if(!log){renderMealSafetyCard();return;}
  if(log.status==='waiting'&&mealSafetyRemainMs(log)<=0){log.status='check';log.updatedAt=Date.now();save();}
  if(log.status==='waiting')startMealSafetyTimer();else renderMealSafetyCard();
}
function mealPlanForToday(create=false){
  const date=localDateKey(new Date());
  let plan=D.mealPlans.find(item=>item&&!item.deletedAt&&item.date===date)||null;
  if(!plan&&create){
    plan=normalizeMealPlan({id:`meal-plan-${date}`,date,createdAt:Date.now(),updatedAt:Date.now()});
    D.mealPlans.push(plan);
  }
  return plan||normalizeMealPlan({id:`meal-plan-${date}`,date,createdAt:0,updatedAt:0});
}
function toggleMealPlanOption(slotId,optionId,checked){
  const slot=MEAL_PLAN_SLOTS.find(item=>item.id===slotId);
  if(!slot||!slot.options.some(option=>option.id===optionId))return;
  const plan=mealPlanForToday(true),state=plan.slots[slotId];
  state.selected=checked?[...new Set([...state.selected,optionId])]:state.selected.filter(id=>id!==optionId);
  state.confirmed=false;plan.updatedAt=Date.now();save();renderMealPlanCard();
}
function toggleMealPlanConfirmed(slotId){
  const slot=MEAL_PLAN_SLOTS.find(item=>item.id===slotId);if(!slot)return;
  const plan=mealPlanForToday(true),state=plan.slots[slotId];
  if(!state.selected.length){toast(`${slot.label}の候補を選んでね`);return;}
  state.confirmed=!state.confirmed;plan.updatedAt=Date.now();save();renderMealPlanCard();
  toast(state.confirmed?`✅ ${slot.label}の食事を確定しました`:`↩️ ${slot.label}を検討中に戻しました`);
}
function renderMealPlanCard(){
  const el=document.getElementById('mealPlanCard');if(!el)return;
  const plan=mealPlanForToday(),now=new Date(),week=['日','月','火','水','木','金','土'][now.getDay()];
  const slots=MEAL_PLAN_SLOTS.map(slot=>{
    const state=plan.slots[slot.id],selected=state.selected;
    const options=slot.options.map(option=>`<label class="meal-plan-option ${selected.includes(option.id)?'selected':''}"><input type="checkbox" ${selected.includes(option.id)?'checked':''} data-action-change="toggleMealPlanOption-e86605a3" data-action-change-args="${actionArgs(slot.id,option.id)}"><span>${esc(option.label)}</span></label>`).join('');
    return `<section class="meal-plan-slot"><div class="meal-plan-slot-head"><strong>${slot.emoji} ${slot.label}</strong><button class="meal-plan-confirm ${state.confirmed?'confirmed':''}" type="button" ${selected.length?'':'disabled'} data-action-click="toggleMealPlanConfirmed-8f98e25a" data-action-click-args="${actionArgs(slot.id)}">${state.confirmed?'✅ 確定済み':'確定する'}</button></div><div class="meal-plan-options">${options}</div></section>`;
  }).join('');
  el.innerHTML=`<div class="meal-plan-head"><strong>🗂️ 今日の食事カード</strong><span class="meal-plan-date">${now.getMonth()+1}/${now.getDate()}（${week}）</span></div><p class="meal-plan-help">候補は複数選択OK。決まった時間帯だけ確定できます。</p>${slots}`;
}
function renderMeal(){
  syncMealViewFromData();
  renderMealCard();renderBoredomCards();renderMealSafetyCard();renderMealFoodCard();renderMealPlanCard();renderMoodButtons();renderMoodIntensityPicker();renderMoodActivityPicker();renderLocCard();renderRecallCard();renderMealHistory();
}
function renderMealRules(){
  const el=document.getElementById('mealRules');if(!el)return;
  const rules=D.foodRules.filter(r=>!r.deletedAt).sort((a,b)=>(b.pinned?1:0)-(a.pinned?1:0)||(b.updatedAt||0)-(a.updatedAt||0));
  el.innerHTML=rules.length?`<div class="meal-fold"><button class="meal-fold-head" type="button" data-action-click="renderMealRules-4dc6b87d">💡 自分ルール ${mealState.ruleOpen?'▾':'▸'}</button>${rules.filter(r=>r.pinned).slice(0,2).map(r=>`<div class="meal-rule"><span>${esc(r.text)}</span></div>`).join('')}<div class="meal-fold-body ${mealState.ruleOpen?'open':''}">${rules.map(r=>`<div class="meal-rule"><span>${esc(r.text)}</span><button type="button" data-action-click="toggleFoodRulePin-110e6efc" data-action-click-args="${actionArgs(r.id)}">${r.pinned?'固定中':'固定'}</button><button type="button" data-action-click="deleteFoodRule-eed6943e" data-action-click-args="${actionArgs(r.id)}">✕</button></div>`).join('')}<div class="meal-inline"><input id="mealRuleInput" type="text" maxlength="120" placeholder="自分ルールを追加" data-action-keydown="submitShortcut-6059cf7a"><button class="btn btn-c btn-sm" type="button" data-action-click="addFoodRule-7a79bccc">追加</button></div></div></div>`:`<button class="text-link" type="button" data-action-click="renderMealRules-521734cc">💡 自分ルールを追加</button>${mealState.ruleOpen?'<div class="meal-inline"><input id="mealRuleInput" type="text" maxlength="120" placeholder="例：まず水を1杯" data-action-keydown="submitShortcut-6059cf7a"><button class="btn btn-c btn-sm" type="button" data-action-click="addFoodRule-7a79bccc">追加</button></div>':''}`;
}
function renderMealActive(){
  const el=document.getElementById('mealActive');if(!el)return;
  if(mealState.urgeOpen){el.innerHTML=urgeFlowHtml();return;}
  if(mealState.view==='conflict'){el.innerHTML=mealConflictHtml();return;}
  if(mealState.view==='timing'){el.innerHTML=mealTimingHtml();return;}
  const s=syncMealViewFromData();if(!s){el.innerHTML='';return;}
  if(mealState.view==='eating')el.innerHTML=mealEatingHtml(s);
  else if(mealState.view==='afterMeal')el.innerHTML=mealAfterMealHtml(s)+cascadeButtonHtml(s);
  else if(mealState.view==='waiting')el.innerHTML='<p class="muted" style="margin-top:8px">待機中です。画面下のバーから記録できます。</p>';
  else if(mealState.view==='afterWait')el.innerHTML=mealAfterWaitHtml(s)+cascadeButtonHtml(s);
  else if(mealState.view==='extra')el.innerHTML=mealExtraHtml(s);
  else if(mealState.view==='stale')el.innerHTML=mealStaleHtml(s);
  else el.innerHTML='';
}
function renderMealStart(){
  const el=document.getElementById('mealStart');if(!el)return;
  if(activeMealSession()||mealState.view==='timing'){el.innerHTML='';return;}
  const templates=D.mealTemplates.filter(t=>!t.deletedAt).sort((a,b)=>(b.builtin?0:1)-(a.builtin?0:1)||(b.useCount||0)-(a.useCount||0)||(b.lastUsedAt||0)-(a.lastUsedAt||0));
  const personal=templates.filter(t=>!t.builtin).length;
  el.innerHTML=`<h2 style="margin-top:10px">何を食べる？</h2>${templates.map(t=>`<div class="meal-tpl-row"><span>${esc(t.emoji)}</span><span class="meal-tpl-name">${esc(t.name)}</span><button class="btn btn-c btn-sm" type="button" data-action-click="requestMealStart-77695af9" data-action-click-args="${actionArgs(t.id)}">はじめる</button></div>`).join('')}<button class="btn btn-g btn-full btn-sm" type="button" data-action-click="renderMealStart-a3d69457" style="margin-top:8px">✏️ 自由入力ではじめる</button>${mealState.freeOpen?'<div class="meal-inline"><input type="text" id="mealFreeInput" maxlength="60" placeholder="何を食べる？（例：コンビニ弁当）" data-action-keydown="submitShortcut-52809a0e"><button class="btn btn-c btn-sm" type="button" data-action-click="startFreeMealFromInput-04c9c966">はじめる</button></div>':''}${!personal?'<button class="btn btn-g btn-sm" type="button" data-action-click="createPersonalMealTemplates-1718d5c9" style="margin-top:8px">定番の食事をつくる</button>':''}<button class="text-link" type="button" data-action-click="openManage-813cff0c" style="display:block;margin-top:7px">テンプレを編集 →</button>`;
}
function mealSessionSummary(s){
  const parts=[];if(s.afterMeal&&s.afterMeal.urge!==null)parts.push(`食後${s.afterMeal.urge}`);
  if(s.waits&&s.waits.length){const w=s.waits[s.waits.length-1];parts.push(`${Math.round((w.plannedSec||0)/60)}分`);}
  if(s.afterWait&&s.afterWait.urge!==null)parts.push(String(s.afterWait.urge));
  if(s.extra&&s.extra.ate===true)parts.push('追加あり');else if(s.extra&&s.extra.ate===false)parts.push('追加なし');
  const waves=D.urgeLogs.filter(u=>!u.deletedAt&&u.phase==='cascade'&&u.mealSessionId===s.id).reverse().sort((a,b)=>(a.at||0)-(b.at||0));
  if(waves.length){const names=[...new Set(waves.flatMap(u=>(u.items||[]).map(i=>i.name).filter(Boolean)))];parts.push(`波${waves.length}回${names.length?`(${names.join('・')})`:''}`);}
  return parts.length?parts.join(' → '):'記録済み';
}
function urgeSettlerLabel(id){return ({water:'水',tea:'お茶',coffee:'コーヒー',wait:'時間',move:'動いた',distract:'別のこと',other:'その他'})[id]||id;}
function urgeResolveMinutes(u){
  if(!u||!u.resolvedAt||!u.at)return null;
  const m=Math.round((u.resolvedAt-u.at)/60000);
  return m<0?null:m;
}
const URGE_BANDS=[
  {label:'深夜',from:23,to:5},{label:'朝',from:5,to:10},{label:'昼',from:10,to:15},
  {label:'夕方',from:15,to:19},{label:'夜',from:19,to:23}
];
function urgeBandLabel(stamp){
  const h=new Date(Number(stamp)||Date.now()).getHours();
  for(const b of URGE_BANDS){
    if(b.from<b.to){if(h>=b.from&&h<b.to)return b.label;}
    else if(h>=b.from||h<b.to)return b.label;
  }
  return '';
}
function clockDiffMinutes(a,b){
  const m=s=>{const d=new Date(Number(s)||0);return d.getHours()*60+d.getMinutes();};
  const diff=Math.abs(m(a)-m(b));
  return Math.min(diff,1440-diff);
}
const URGE_SIMILAR_WINDOW_MIN=120;
function similarUrges(strength,at,limit,excludeId){
  const base=Number(at)||Date.now();
  const pool=D.urgeLogs.filter(u=>u&&!u.deletedAt&&u.id!==excludeId&&Number(u.at));
  const rank=(a,b)=>{
    const sa=a.strength===null?99:Math.abs(a.strength-(strength===null?5:strength));
    const sb=b.strength===null?99:Math.abs(b.strength-(strength===null?5:strength));
    return sa-sb||(b.at||0)-(a.at||0);
  };
  const near=pool.filter(u=>clockDiffMinutes(u.at,base)<=URGE_SIMILAR_WINDOW_MIN).sort(rank);
  if(near.length)return {mode:'time',band:urgeBandLabel(base),list:near.slice(0,limit)};
  const byStrength=pool.slice().sort(rank);
  if(byStrength.length)return {mode:'strength',band:urgeBandLabel(base),list:byStrength.slice(0,limit)};
  return {mode:'none',band:urgeBandLabel(base),list:[]};
}
function urgeRecallLine(u){
  const d=new Date(u.at||0);
  const when=`${d.getMonth()+1}/${d.getDate()} ${String(d.getHours()).padStart(2,'0')}:${String(d.getMinutes()).padStart(2,'0')}`;
  const did=(u.settledBy&&u.settledBy.length)
    ? u.settledBy.map(urgeSettlerLabel).join('・')
    : (u.outcome==='ate'&&u.items&&u.items.length ? mealItemsLabel(u.items) : '');
  const mins=urgeResolveMinutes(u);
  let result;
  if(u.outcome==='settled')result=mins!==null?`${mins}分で落ち着いた`:'落ち着いた';
  else if(u.outcome==='ate')result='食べた';
  else if(u.outcome==='open')result=`まだ続いてる${u.rechecks&&u.rechecks.length?`×${u.rechecks.length}`:''}`;
  else result='記録のみ';
  return `${when} ⚡${u.strength===null?'':u.strength}${did?` → ${esc(did)}`:''} → ${result}`;
}
function urgeRecallHtml(strength,at,limit,excludeId,compact){
  const r=similarUrges(strength,at,limit,excludeId);
  if(r.mode==='none')
    return `<div class="urge-recall"><p class="muted">この時間帯の記録はまだありません。これが最初の1件になります。</p></div>`;
  const head=r.mode==='strength'?'近い強さの記録'
    :(compact?`${r.band}ごろ、このくらいのとき`:`${r.band}ごろの記録`);
  return `<div class="urge-recall"><p class="urge-recall-head">${esc(head)}</p>`
    +r.list.map(u=>`<div class="urge-recall-row">${urgeRecallLine(u)}</div>`).join('')+`</div>`;
}
function todayThreadItems(){
  const key=localDateKey(new Date()),items=[];
  const sameDay=s=>s&&localDateKey(new Date(Number(s)||0))===key;
  for(const w of D.wakeLogs)if(!w.deletedAt&&sameDay(w.at))items.push({at:w.at,text:'☀️ 起床'});
  for(const s of D.mealSessions)if(!s.deletedAt&&sameDay(s.startedAt))
    items.push({at:s.startedAt,text:`🍽 ${esc(s.label||'食事')}`});
  for(const u of D.urgeLogs)if(!u.deletedAt&&sameDay(u.at)){
    const did=(u.settledBy&&u.settledBy.length)?u.settledBy.map(urgeSettlerLabel).join('・')
      :(u.outcome==='ate'&&u.items&&u.items.length?mealItemsLabel(u.items):'');
    const tail=u.outcome==='open'?' まだ続いてる':(did?` → ${esc(did)}`:'');
    items.push({at:u.at,text:`⚡${u.strength===null?'':u.strength}${tail}`});
  }
  return items.sort((a,b)=>(b.at||0)-(a.at||0)).slice(0,5);
}
function renderRecallCard(){
  const el=document.getElementById('recallCard');if(!el)return;
  const today=todayThreadItems();
  const recall=urgeRecallHtml(null,Date.now(),3,null,false);
  const empty=!today.length&&!D.urgeLogs.some(u=>!u.deletedAt);
  el.innerHTML=`<div class="meal-card-row"><div class="meal-grow"><strong>🔎 ふりかえり</strong></div>`
    +`<button class="text-link" type="button" data-action-click="openMealHistory-41da0494">履歴を見る ↓</button></div>`
    +(empty?'<p class="muted" style="margin-top:6px">まだ記録がありません。⚡を押すと、ここに残ります。</p>'
      :(today.length?`<p class="urge-recall-head" style="margin-top:6px">今日</p>`
        +today.map(i=>`<div class="urge-recall-row">${hhmm(i.at)} ${i.text}</div>`).join(''):'')
       +recall);
}
function hhmm(s){const d=new Date(Number(s)||0);
  return `${String(d.getHours()).padStart(2,'0')}:${String(d.getMinutes()).padStart(2,'0')}`;}
function openMealHistory(){
  showScreen('scr-meal');
  requestAnimationFrame(()=>document.getElementById('mealHistory').scrollIntoView({behavior:'smooth',block:'start'}));
}
function urgeResultLabel(u){
  if(u.outcome==='ate'){const items=mealItemsLabel(u.items);return `食べた${items?`(${items})`:''}`;}
  if(u.outcome==='settled'){const by=(u.settledBy||[]).map(urgeSettlerLabel).join('・');return `収まった${by?`(${by})`:''}`;}
  if(u.outcome==='open')return '様子見';
  return '記録のみ';
}
function urgeHistorySummary(u){return `⚡${u.strength===null?'':u.strength} → ${u.outcome==='settled'?'😌 ':u.outcome==='ate'?'🥨 ':u.outcome==='open'?'👀 ':''}${urgeResultLabel(u)}`;}
function renderMealHistory(){
  const el=document.getElementById('mealHistory');if(!el)return;el.innerHTML='';
  const list=[...D.mealSessions.filter(s=>!s.deletedAt&&s.status==='closed').map(data=>({kind:'meal',stamp:data.startedAt||0,data})),
    ...D.urgeLogs.filter(u=>!u.deletedAt&&u.phase==='standalone').map(data=>({kind:'urge',stamp:data.at||0,data}))].sort((a,b)=>b.stamp-a.stamp).slice(0,10);
  if(!list.length){el.innerHTML='<p class="muted">まだ食事や衝動の記録はありません。まずは1回、記録してみましょう。</p>';return;}
  for(const event of list){
    const d=new Date(event.stamp),row=document.createElement('div');row.className='meal-hist-row';
    if(event.kind==='meal'){
      const s=event.data;row.innerHTML=`<div class="meal-hist-main"><div class="meal-hist-title">${esc(s.label)}</div><div class="meal-hist-meta">${d.getMonth()+1}/${d.getDate()} ${String(d.getHours()).padStart(2,'0')}:${String(d.getMinutes()).padStart(2,'0')}　${esc(mealSessionSummary(s))}</div></div><button class="btn btn-g btn-sm meal-save-tpl" type="button">＋テンプレに保存</button><button class="btn btn-g btn-sm meal-delete" type="button">✕</button>`;
      row.querySelector('.meal-save-tpl').onclick=()=>saveSessionAsTemplate(s.id);row.querySelector('.meal-delete').onclick=e=>twoTap(e.currentTarget,'削除？',()=>deleteMealSession(s.id));
    }else{
      const u=event.data;row.innerHTML=`<div class="meal-hist-main"><div class="meal-hist-title">${esc(urgeHistorySummary(u))}</div><div class="meal-hist-meta">${d.getMonth()+1}/${d.getDate()} ${String(d.getHours()).padStart(2,'0')}:${String(d.getMinutes()).padStart(2,'0')}</div></div><button class="btn btn-g btn-sm meal-delete" type="button">✕</button>`;
      row.querySelector('.meal-delete').onclick=e=>twoTap(e.currentTarget,'削除？',()=>deleteUrgeLog(u.id));
    }
    el.appendChild(row);
  }
}
function renderMealTemplateManager(){
  const list=document.getElementById('mealTemplateManageList');if(!list)return;list.innerHTML='';
  const templates=D.mealTemplates.filter(t=>!t.deletedAt).sort((a,b)=>(b.builtin?0:1)-(a.builtin?0:1)||(b.useCount||0)-(a.useCount||0));
  if(!templates.length)list.innerHTML='<p class="muted">食事テンプレはまだありません。自由入力からでも始められます。</p>';
  for(const t of templates){
    const row=document.createElement('div');row.className='meal-tpl-row';
    row.innerHTML=`<span>${esc(t.emoji)}</span><span class="meal-tpl-name">${esc(t.name)}${t.builtin?' <small class="muted">同梱</small>':''}</span><button class="btn btn-g btn-sm meal-edit" type="button">✏️ 編集</button><button class="btn btn-g btn-sm meal-delete" type="button">✕</button>`;
    row.querySelector('.meal-edit').onclick=()=>openMealTemplateEditor(t.id);
    row.querySelector('.meal-delete').onclick=e=>twoTap(e.currentTarget,'削除？',()=>deleteMealTemplate(t.id));list.appendChild(row);
    if(mealState.tplEditId===t.id){
      const editor=document.createElement('div');editor.className='habit-editor meal-template-editor';
      const meta=mealState.tplDraftMeta||{name:t.name,emoji:t.emoji,effortLevel:t.effortLevel};
      editor.innerHTML=`<div class="habit-editor-grid"><div class="field"><label>絵文字</label><input class="meal-edit-emoji" type="text" maxlength="8" value="${esc(meta.emoji)}"></div><div class="field"><label>名前</label><input class="meal-edit-name" type="text" maxlength="60" value="${esc(meta.name)}"></div></div><div class="field"><label>手間レベル</label><select class="meal-edit-effort"><option value="">未指定</option>${MEAL_EFFORTS.map(e=>`<option value="${e.id}" ${meta.effortLevel===e.id?'selected':''}>${esc(e.label)}</option>`).join('')}</select></div><div class="field"><label>品目</label><div class="meal-editor-items">${mealState.tplDraftItems.map((i,index)=>`<div class="meal-editor-item" data-existing="1"><input class="meal-item-name" type="text" maxlength="40" value="${esc(i.name)}" placeholder="品目"><input class="meal-item-amount" type="text" maxlength="20" value="${esc(i.amount)}" placeholder="量"><button type="button" data-action-click="removeMealTemplateItem-a8ca7567" data-action-click-args="${actionArgs(index)}">✕</button></div>`).join('')}</div><div class="meal-editor-item"><input class="meal-new-item-name" type="text" maxlength="40" placeholder="品目を追加"><input class="meal-new-item-amount" type="text" maxlength="20" placeholder="量"><button type="button" data-action-click="addMealTemplateItem-99ce7a5c">＋</button></div></div><div class="habit-editor-actions"><button class="btn btn-c btn-sm" type="button" data-action-click="saveMealTemplateEditor-003d0e5c" data-action-click-args="${actionArgs(t.id)}">💾 保存</button><button class="btn btn-g btn-sm" type="button" data-action-click="openMealTemplateEditor-1e081bf8" data-action-click-args="${actionArgs(t.id)}">キャンセル</button></div>`;
      list.appendChild(editor);
    }
  }
}
function openFoodItemEditor(id){mealState.foodEditId=mealState.foodEditId===id?null:id;renderFoodItemManager();}
function addFoodItem(){
  const nameInput=document.getElementById('foodNameInput'),emojiInput=document.getElementById('foodEmojiInput');
  const name=String(nameInput&&nameInput.value||'').trim().slice(0,40),emoji=String(emojiInput&&emojiInput.value||'🥨').trim().slice(0,8)||'🥨';
  if(!name){toast('食べるものの名前を入力してね');return;}
  if(D.foodItems.some(x=>!x.deletedAt&&x.name===name)){toast('同じ名前が登録されています');return;}
  const now=Date.now();D.foodItems.push(normalizeFoodItem({name,emoji,createdAt:now,updatedAt:now}));
  if(nameInput)nameInput.value='';
  save();renderFoodItemManager();renderMealFoodCard();renderMealCard();renderMealActive();toast(`＋ ${emoji} ${name}を追加しました`);
}
function saveFoodItemEditor(id){
  const f=D.foodItems.find(x=>x.id===id&&!x.deletedAt);if(!f)return;
  const editor=[...document.querySelectorAll('.food-item-editor')].find(x=>x.dataset.foodId===id);if(!editor)return;
  const name=String(editor.querySelector('.food-edit-name').value||'').trim().slice(0,40),emoji=String(editor.querySelector('.food-edit-emoji').value||'🥨').trim().slice(0,8)||'🥨';
  if(!name){toast('名前を入力してね');return;}
  if(D.foodItems.some(x=>x.id!==id&&!x.deletedAt&&x.name===name)){toast('同じ名前が登録されています');return;}
  const oldName=f.name;
  f.name=name;f.emoji=emoji;f.updatedAt=Date.now();
  for(const s of D.mealSessions)if(!s.deletedAt&&s.status!=='closed')for(const item of s.items||[])if(item.name===oldName)item.name=name;
  if(mealState.learnedItems.has(oldName)){mealState.learnedItems.delete(oldName);mealState.learnedItems.add(name);}
  mealState.foodEditId=null;save();renderFoodItemManager();renderMealFoodCard();renderMealCard();renderMealActive();toast('💾 よく食べるものを保存しました');
}
function deleteFoodItem(id){
  const f=D.foodItems.find(x=>x.id===id);if(!f)return;const now=Date.now();f.deletedAt=now;f.updatedAt=now;f.name='';f.emoji='';f.useCount=0;
  if(mealState.foodEditId===id)mealState.foodEditId=null;save();renderFoodItemManager();renderMealFoodCard();renderMealCard();renderMealActive();toast('🗑 よく食べるものから削除しました');
}
function renderFoodItemManager(){
  const list=document.getElementById('foodItemManageList');if(!list)return;list.innerHTML='';
  const items=D.foodItems.filter(f=>!f.deletedAt&&f.name).sort((a,b)=>(b.useCount||0)-(a.useCount||0)||(b.lastUsedAt||0)-(a.lastUsedAt||0));
  if(!items.length){list.innerHTML='<p class="muted">食事や衝動を記録すると、ここに単品が追加されます。</p>';return;}
  for(const f of items){
    const row=document.createElement('div');row.className='meal-tpl-row';row.innerHTML=`<span>${esc(f.emoji)}</span><span class="meal-tpl-name">${esc(f.name)} <small class="muted">${f.useCount||0}回</small></span><button class="btn btn-g btn-sm food-edit" type="button">✏️ 編集</button><button class="btn btn-g btn-sm food-delete" type="button">✕</button>`;
    row.querySelector('.food-edit').onclick=()=>openFoodItemEditor(f.id);row.querySelector('.food-delete').onclick=e=>twoTap(e.currentTarget,'削除？',()=>deleteFoodItem(f.id));list.appendChild(row);
    if(mealState.foodEditId===f.id){
      const editor=document.createElement('div');editor.className='habit-editor food-item-editor';editor.dataset.foodId=f.id;
      editor.innerHTML=`<div class="habit-editor-grid"><div class="field"><label>絵文字</label><input class="food-edit-emoji" type="text" maxlength="8" value="${esc(f.emoji)}"></div><div class="field"><label>名前</label><input class="food-edit-name" type="text" maxlength="40" value="${esc(f.name)}"></div></div><div class="habit-editor-actions"><button class="btn btn-c btn-sm food-save" type="button">💾 保存</button><button class="btn btn-g btn-sm food-cancel" type="button">キャンセル</button></div>`;
      editor.querySelector('.food-save').onclick=()=>saveFoodItemEditor(f.id);editor.querySelector('.food-cancel').onclick=()=>openFoodItemEditor(f.id);list.appendChild(editor);
    }
  }
}
function mealTagLabel(id){const t=MEAL_TAGS.find(x=>x.id===id);return t?t.label:id;}
function mealEffortLabel(id){const e=MEAL_EFFORTS.find(x=>x.id===id);return e?e.label:'';}
function mealChangeLabel(id){const c=MEAL_CHANGES.find(x=>x.id===id);return c?c.label:'';}
function mealActionLabel(id){const a=MEAL_WAIT_ACTIONS.find(x=>x.id===id);return a?a.label:id;}
function mealItemsLabel(items){return (Array.isArray(items)?items:[]).map(i=>`${i.name||''}${i.amount?` ${i.amount}`:''}`.trim()).filter(Boolean).join('／');}
function wakeForStamp(stamp){
  const key=localDateKey(new Date(stamp));return D.wakeLogs.filter(w=>!w.deletedAt&&w.date===key).sort((a,b)=>(b.updatedAt||b.at||0)-(a.updatedAt||a.at||0))[0]||null;
}
function mealForUrge(u){return u.mealSessionId?D.mealSessions.find(s=>s.id===u.mealSessionId&&!s.deletedAt)||null:null;}
function urgeWakeMinutes(u){const w=wakeForStamp(u.at);if(!w)return null;const m=Math.round((u.at-w.at)/60000);return m<0?null:m;}
function urgeMealMinutes(u){const s=u.phase==='cascade'?mealForUrge(u):null;if(!s||!s.endedAt)return null;const m=Math.round((u.at-s.endedAt)/60000);return m<0?null:m;}
function urgeContextLabel(u){
  const parts=[];if(u.place==='home')parts.push('家');else if(u.place==='out')parts.push('外');if(u.watching===true)parts.push('見ながら');else if(u.watching===false)parts.push('ながらなし');return parts.join('・');
}
function urgeTimelineDetail(u){
  const mins=urgeResolveMinutes(u);
  const parts=[`結果:${urgeResultLabel(u)}${mins!==null?`（${mins}分）`:''}`],context=urgeContextLabel(u),mealMin=urgeMealMinutes(u),wakeMin=urgeWakeMinutes(u);
  if(context)parts.push(`文脈:${context}`);if(mealMin!==null)parts.push(`食事から${mealMin}分`);if(wakeMin!==null)parts.push(`起床から${wakeMin}分`);
  if(u.rechecks&&u.rechecks.length)parts.push(`再確認${u.rechecks.length}回`);
  if(u.tags&&u.tags.length)parts.push(`タグ:${u.tags.map(mealTagLabel).join(',')}`);return parts.join('／');
}
function mealTimelineItems(cutoff,now){
  const items=[],detail=!!(D.mealPrefs&&D.mealPrefs.showTimelineDetail);
  const push=(kind,icon,label,text,stamp)=>{stamp=Number(stamp)||0;if(stamp>=cutoff&&stamp<=now)items.push({kind,icon,label,text,stamp});};
  for(const w of D.wakeLogs)if(!w.deletedAt)push('wake','☀️','起床','起床',w.at);
  if(detail)for(const u of D.urgeLogs)if(!u.deletedAt)push('urge','⚡',`衝動${u.strength===null?'':u.strength}`,urgeResultLabel(u),u.at);
  for(const s of D.mealSessions){
    if(s.deletedAt)continue;
    push('meal','🍽','食事',s.label||'食事',s.startedAt);
    if(!detail)continue;
    if(s.afterMeal&&s.afterMeal.urge!==null)push('meal','🍽','食後の記録',`もっと食べたい ${s.afterMeal.urge}`,s.afterMeal.at);
    if(s.afterWait&&s.afterWait.urge!==null){
      const w=s.waits&&s.waits[s.waits.length-1],min=w?Math.max(1,Math.round((w.plannedSec||0)/60)):0,change=mealChangeLabel(s.afterWait.change);
      push('meal','⏳',`${min}分待ったあと`,`もっと食べたい ${s.afterWait.urge}${change?`（${change}）`:''}`,s.afterWait.at);
    }
    if(s.extra&&s.extra.ate===true)push('meal','🍚','追加で食べた',mealItemsLabel(s.extra.items)||'（内容は未記録）',s.extra.at);
  }
  if(detail)for(const log of D.locLogs)if(!log.deletedAt)push('meal','🧭',`LOC ${log.strength===null?'':log.strength}`,locOnsetLabel(log.onset),log.at);
  if(detail)for(const log of D.mealSafetyLogs)if(!log.deletedAt&&log.status==='closed')push('meal','🫶','安心練習',mealSafetyOutcomeLabel(log.outcome),log.completedAt||log.startedAt);
  return items;
}
function mealTimelineRows(overrides={}){
  const rows=[],prefs=Object.assign(defaultMealPrefs(),D.mealPrefs||{},overrides),tagText=tags=>(tags&&tags.length?tags.map(mealTagLabel).join(','):'なし');
  for(const s of D.mealSessions){
    if(s.deletedAt)continue;
    const base=[];
    if(s.before){if(s.before.hunger!==null)base.push(`食前空腹${s.before.hunger}`);if(s.before.sleepiness!==null)base.push(`眠気${s.before.sleepiness}`);if(s.before.stress!==null)base.push(`ストレス${s.before.stress}`);}
    if(prefs.csvIncludeItems&&s.items.length)base.push(`品目:${mealItemsLabel(s.items)}`);
    const effort=mealEffortLabel(s.effortLevel);if(effort)base.push(`手間:${effort}`);
    if(prefs.csvIncludeNotes&&s.note)base.push(`メモ:${s.note}`);
    rows.push({stamp:s.startedAt,dateTime:timelineDateTime(s.startedAt),type:'食事',content:s.label||'食事',routine:'',step:'',detail:base.join('／')});
    if(s.afterMeal&&s.afterMeal.urge!==null){
      const min=s.endedAt&&s.startedAt?Math.max(0,Math.round((s.afterMeal.at-s.startedAt)/60000)):0;
      rows.push({stamp:s.afterMeal.at,dateTime:timelineDateTime(s.afterMeal.at),type:'食後の状態',content:`もっと食べたい ${s.afterMeal.urge}`,routine:'',step:'',detail:`食事から${min}分／タグ:${tagText(s.afterMeal.tags)}`});
    }
    for(const w of s.waits||[]){
      const planned=Math.max(1,Math.round((w.plannedSec||0)/60)),ended=w.completedAt||w.endsAt;
      const actions=(w.actions||[]).map(mealActionLabel).join(',')||'なし',endedLabel=w.endedBy==='time'?'時間到達':'自分で終了';
      rows.push({stamp:w.startedAt,dateTime:timelineDateTime(w.startedAt),type:'待機',content:`${planned}分待った`,routine:'',step:'',detail:`行動:${actions}／終了:${endedLabel}${ended?`／実績${Math.max(0,Math.round((ended-w.startedAt)/60000))}分`:''}`});
    }
    if(s.afterWait&&s.afterWait.urge!==null)rows.push({stamp:s.afterWait.at,dateTime:timelineDateTime(s.afterWait.at),type:'待機後の状態',content:`もっと食べたい ${s.afterWait.urge}`,routine:'',step:'',detail:`変化:${mealChangeLabel(s.afterWait.change)||'未入力'}／タグ:${tagText(s.afterWait.tags)}`});
    if(s.extra&&s.extra.ate===true)rows.push({stamp:s.extra.at,dateTime:timelineDateTime(s.extra.at),type:'追加で食べた',content:mealItemsLabel(s.extra.items)||'（内容は未記録）',routine:'',step:'',detail:`タイミング:${s.extra.when==='before_wait'?'待機前':'待機後'}`});
  }
  if(prefs.csvIncludeUrges){
    for(const w of D.wakeLogs)if(!w.deletedAt)rows.push({stamp:w.at,dateTime:timelineDateTime(w.at),type:'起床',content:'起床',routine:'',step:'',detail:''});
    for(const u of D.urgeLogs)if(!u.deletedAt)rows.push({stamp:u.at,dateTime:timelineDateTime(u.at),type:'衝動',content:`食べたい${u.strength===null?'':` ${u.strength}`}`,routine:'',step:'',detail:urgeTimelineDetail(u)});
  }
  for(const log of D.locLogs)if(!log.deletedAt){
    const details=[`開始:${locOnsetLabel(log.onset)}`,log.hunger!==null?`空腹${log.hunger}`:'',log.scarcityFear!==null?`次まで不安${log.scarcityFear}`:'',log.secureMore!==null?`確保したい${log.secureMore}`:'',log.endingDistress!==null?`終了のつらさ${log.endingDistress}`:'',log.distress!==null?`苦痛${log.distress}`:'',log.restriction!==null?`制限感${log.restriction}`:'',log.triggers.length?`手がかり:${log.triggers.map(locTriggerLabel).join(',')}`:'',log.features.length?`特徴:${log.features.map(id=>{const x=LOC_FEATURES.find(v=>v.id===id);return x?x.label:id;}).join(',')}`:'',log.place==='home'?'家':log.place==='out'?'外':'',log.alone===true?'一人':log.alone===false?'誰かと':'',log.note].filter(Boolean);
    rows.push({stamp:log.at,dateTime:timelineDateTime(log.at),type:'LOC',content:`制御喪失感 ${log.strength===null?'':log.strength}${log.food?`：${log.food}`:''}`,routine:'',step:'',detail:details.join('／')});
  }
  for(const log of D.mealSafetyLogs)if(!log.deletedAt&&log.status==='closed'){
    const stamp=log.completedAt||log.startedAt;
    rows.push({stamp,dateTime:timelineDateTime(stamp),type:'安心練習',content:mealSafetyOutcomeLabel(log.outcome),routine:'',step:'',detail:`開始時の怖さ:${log.beforeFear===null?'未入力':log.beforeFear}／待機:${Math.max(0,Math.round(((log.completedAt||log.endsAt)-log.startedAt)/60000))}分`});
  }
  return rows;
}
function buildMealCsv(){
  const head=['開始日時','終了日時','食事時間分','内容','手間','食前空腹','食前眠気','食前ストレス','食後の欲求','食後タグ','待機回数','待機予定分','待機実績分','待機中の行動','待機後の欲求','欲求の変化','待機後タグ','追加で食べた','追加の内容','メモ','開始タイミング','場所','ながら'];
  const lines=[head.join(',')],score=v=>v===null||v===undefined?'':v;
  const list=D.mealSessions.filter(s=>!s.deletedAt).sort((a,b)=>(a.startedAt||0)-(b.startedAt||0));
  for(const s of list){
    const waits=s.waits||[],planned=waits.reduce((n,w)=>n+(Number(w.plannedSec)||0),0)/60;
    const actual=waits.reduce((n,w)=>n+Math.max(0,((w.completedAt||Math.min(Date.now(),w.endsAt||Date.now()))-(w.startedAt||0))/1000),0)/60;
    const actions=[...new Set(waits.flatMap(w=>w.actions||[]))].map(mealActionLabel).join('／');
    const content=[s.label,mealItemsLabel(s.items)].filter(Boolean).join('：');
    const row=[timelineDateTime(s.startedAt),s.endedAt?timelineDateTime(s.endedAt):'',s.endedAt?Number(((s.endedAt-s.startedAt)/60000).toFixed(1)):'',content,mealEffortLabel(s.effortLevel),
      score(s.before&&s.before.hunger),score(s.before&&s.before.sleepiness),score(s.before&&s.before.stress),score(s.afterMeal&&s.afterMeal.urge),(s.afterMeal&&s.afterMeal.tags||[]).map(mealTagLabel).join('／'),
      waits.length,waits.length?Number(planned.toFixed(1)):'',waits.length?Number(actual.toFixed(1)):'',actions,score(s.afterWait&&s.afterWait.urge),mealChangeLabel(s.afterWait&&s.afterWait.change),(s.afterWait&&s.afterWait.tags||[]).map(mealTagLabel).join('／'),
      s.extra&&s.extra.ate===true?'あり':s.extra&&s.extra.ate===false?'なし':'',s.extra&&s.extra.ate===true?mealItemsLabel(s.extra.items):'',s.note||'',
      s.startTiming==='before'?'食前':s.startTiming==='during'?'食事中':'',s.place==='home'?'家':s.place==='out'?'外':'',s.watching===true?'あり':s.watching===false?'なし':''];
    lines.push(row.map(timelineCsvEsc).join(','));
  }
  return lines.join('\n');
}
function exportMealCsv(){download('meal_sessions.csv',buildMealCsv());toast('🍽 食事CSVを書き出しました');}
function buildUrgeCsv(){
  const head=['日時','強さ','種別','結果','何が効いたか','食べたもの','タグ','関連食事','場所','ながら','起床からの分','食事からの分','メモ','再確認回数','再確認時刻','収まるまでの分'],lines=[head.join(',')];
  const list=D.urgeLogs.filter(u=>!u.deletedAt).sort((a,b)=>(a.at||0)-(b.at||0));
  for(const u of list){
    const s=mealForUrge(u),wakeMin=urgeWakeMinutes(u),mealMin=urgeMealMinutes(u);
    const outcome=u.outcome==='ate'?'食べた':u.outcome==='settled'?'収まった':u.outcome==='open'?'様子見':'記録のみ';
    const row=[timelineDateTime(u.at),u.strength===null?'':u.strength,u.phase==='cascade'?'食後の波':'単独',outcome,(u.settledBy||[]).map(urgeSettlerLabel).join('／'),mealItemsLabel(u.items),(u.tags||[]).map(mealTagLabel).join('／'),s?s.label:'',u.place==='home'?'家':u.place==='out'?'外':'',u.watching===true?'あり':u.watching===false?'なし':'',wakeMin===null?'':wakeMin,mealMin===null?'':mealMin,u.note||'',
      (u.rechecks||[]).length||'',(u.rechecks||[]).map(t=>new Date(t).toTimeString().slice(0,5)).join('／'),
      urgeResolveMinutes(u)===null?'':urgeResolveMinutes(u)];
    lines.push(row.map(timelineCsvEsc).join(','));
  }
  return lines.join('\n');
}
function exportUrgeCsv(){download('urge_logs.csv',buildUrgeCsv());toast('⚡ 衝動CSVを書き出しました');}
function buildLocCsv(){
  const head=['日時','LOC強さ','始まった時点','食前空腹','次まで持たない不安','もっと確保したい感じ','食事終了のつらさ','苦痛','最近の制限感','特徴','手がかり','場所','一人','食べていたもの','メモ'],lines=[head.join(',')];
  const score=v=>v===null||v===undefined?'':v,list=D.locLogs.filter(x=>!x.deletedAt).sort((a,b)=>(a.at||0)-(b.at||0));
  for(const log of list){
    const features=log.features.map(id=>{const x=LOC_FEATURES.find(v=>v.id===id);return x?x.label:id;}).join('／');
    const row=[timelineDateTime(log.at),score(log.strength),locOnsetLabel(log.onset),score(log.hunger),score(log.scarcityFear),score(log.secureMore),score(log.endingDistress),score(log.distress),score(log.restriction),features,log.triggers.map(locTriggerLabel).join('／'),log.place==='home'?'家':log.place==='out'?'外':'',log.alone===true?'はい':log.alone===false?'いいえ':'',log.food,log.note];
    lines.push(row.map(timelineCsvEsc).join(','));
  }
  return lines.join('\n');
}
function exportLocCsv(){download('loc_logs.csv',buildLocCsv());toast('🧭 LOC CSVを書き出しました');}
const MERGE_COLLECTIONS=['mealSessions','mealTemplates','foodRules','urgeLogs','foodItems','wakeLogs','locLogs','mealPlans','mealSafetyLogs','personalNotes','simpleNotes','moodLogs','habitLogs','todayTaskLogs','journeyLogs','stopwatchLogs','routineRunLogs','activityPages','rewards','rewardRedemptions','rewardPointEvents','aiComments'];
function mergeMealCollections(local,remote){
  remote.apiUsage=apiUsageMerge(local.apiUsage,remote.apiUsage,apiUsageReadLocal());
  const legacyXp=Math.max(legacyXpOpeningCandidate(local),legacyXpOpeningCandidate(remote));
  const openingAmounts=[...(Array.isArray(local&&local.rewardPointEvents)?local.rewardPointEvents:[]),...(Array.isArray(remote&&remote.rewardPointEvents)?remote.rewardPointEvents:[])].filter(isOpeningRewardPointEvent).map(event=>Math.floor(Number(event.amount)||0));
  const openingBaseline=Math.max(legacyXp,...openingAmounts,0);
  for(const k of MERGE_COLLECTIONS){
    const l=Array.isArray(local[k])?local[k]:[],r=Array.isArray(remote[k])?remote[k]:[],map=new Map();
    for(const it of r)if(it&&it.id)map.set(it.id,it);
    for(const it of l){
      if(!it||!it.id)continue;const prev=map.get(it.id);
      if(!prev){map.set(it.id,it);continue;}
      if((Number(it.updatedAt)||0)>(Number(prev.updatedAt)||0))map.set(it.id,it);
    }
    remote[k]=[...map.values()];
  }
  ensureOpeningRewardPointSnapshot(remote,openingBaseline);
}
function mealWaitRemainMs(){const w=activeWait();return w?Math.max(0,w.endsAt-Date.now()):0;}
function mealWaitTime(ms){
  const sec=Math.max(0,Math.ceil(ms/1000));return `${Math.floor(sec/60)}:${String(sec%60).padStart(2,'0')}`;
}
function startMealWaitTimer(){
  stopMealWaitTimer();mealWaitTick();
  if(activeWait()&&mealWaitRemainMs()>0)mealState.waitTimer=setInterval(mealWaitTick,1000);
}
function stopMealWaitTimer(){if(mealState.waitTimer!==null)clearInterval(mealState.waitTimer);mealState.waitTimer=null;}
function mealWaitTick(){
  const w=activeWait();if(!w){stopMealWaitTimer();renderMealWaitBar(0);return;}
  const ms=mealWaitRemainMs();renderMealWaitBar(ms);renderMealCard();if(ms<=0)onMealWaitFinished(false);
}
function onMealWaitFinished(silent){
  const w=activeWait();if(!w)return;stopMealWaitTimer();renderMealWaitBar(0);renderMealCard();
  if(mealState.finishedWaitId===w.id)return;mealState.finishedWaitId=w.id;
  if(silent)return;
  const min=Math.max(1,Math.round((w.plannedSec||300)/60));toast(`⏳ ${min}分たちました`);
  if(D.mealPrefs.soundOnWaitEnd&&D.settings.sound)poan(660,.3,.12);
  if(D.mealPrefs.speakOnWaitEnd&&!(run&&!run.paused))speak(`${min}分たちました。いま、どのくらい食べたい気持ちですか。`);
}
function renderMealWaitBar(remainMs){
  const el=document.getElementById('mealWaitBar');if(!el)return;
  const s=activeMealSession(),w=activeWait(),show=!!(s&&s.status==='waiting'&&w);
  el.classList.toggle('show',show);document.body.classList.toggle('meal-waiting',show);
  if(!show){el.classList.remove('done');el.innerHTML='';return;}
  const done=remainMs<=0,min=Math.max(1,Math.round((w.plannedSec||300)/60));el.classList.toggle('done',done);
  el.innerHTML=done?`<div class="meal-card-row"><strong class="meal-grow">⏳ ${min}分たちました</strong><button class="btn btn-p btn-sm" type="button" data-action-click="endMealWait-2f40c20b">答える</button></div>`:`<div><strong>⏳ あと ${mealWaitTime(remainMs)}</strong><div class="muted">水を飲む、片づける。好きに過ごしてOK</div></div><div class="meal-wait-actions"><button class="btn btn-g" type="button" data-action-click="addWaitAction-ad2d5717">💧水</button><button class="btn btn-g" type="button" data-action-click="addWaitAction-17e05df9">🍽片づけ</button><button class="btn btn-g" type="button" data-action-click="endMealWait-a25051f2">✅落ち着いた</button><button class="btn btn-g" type="button" data-action-click="endMealWait-bb798b64">🍚まだ食べたい</button></div>`;
}
function resumeMealWait(){
  const w=activeWait();if(!w){stopMealWaitTimer();renderMealWaitBar(0);return;}
  const ms=mealWaitRemainMs();if(ms<=0){stopMealWaitTimer();renderMealWaitBar(0);mealState.finishedWaitId=w.id;renderMealCard();return;}
  renderMealWaitBar(ms);if(mealState.waitTimer===null)mealState.waitTimer=setInterval(mealWaitTick,1000);
}
function restoreMealState(){
  restoreMealSafetyState();stopMealWaitTimer();mealState.finishedWaitId=null;mealState.activeId=null;mealState.view='idle';mealState.pendingStart=null;
  mealState.urgeOpen=false;mealState.urgeDraft=null;mealState.pendingUrgeId=null;mealState.learnedItems=new Set();
  const s=activeMealSession();if(!s){renderMealWaitBar(0);renderMealCard();return;}
  if(s.status==='waiting'){
    const w=activeWait();
    if(!w){s.status='eating';mealState.view=s.endedAt?'afterMeal':'eating';touchMeal(s);renderMealWaitBar(0);}
    else if(w.endsAt>Date.now()){mealState.view='waiting';startMealWaitTimer();}
    else{mealState.view='waiting';mealState.finishedWaitId=w.id;renderMealWaitBar(0);}
  }else if(!s.endedAt&&Date.now()-(s.startedAt||Date.now())>=6*60*60*1000){mealState.view='stale';renderMealWaitBar(0);}
  else if(s.extra&&s.extra.ate)mealState.view='extra';
  else if(s.endedAt&&s.afterWait)mealState.view='afterWait';
  else if(s.endedAt)mealState.view='afterMeal';
  else mealState.view='eating';
  renderMealCard();renderMealActive();
}
function resumeMealSafetyTimer(){
  const log=activeMealSafetyLog();if(!log){stopMealSafetyTimer();renderMealSafetyCard();return;}
  if(log.status==='waiting'&&mealSafetyRemainMs(log)>0){if(mealState.safetyTimer===null)startMealSafetyTimer();else renderMealSafetyCard();}
  else mealSafetyTick();
}
document.addEventListener('visibilitychange',()=>{if(!document.hidden){resumeMealWait();resumeMealSafetyTimer();}});
window.addEventListener('focus',()=>{resumeMealWait();resumeMealSafetyTimer();});
window.addEventListener('pageshow',()=>{resumeMealWait();resumeMealSafetyTimer();});
/* ============ 🍽 MEAL SUPPORT END ============ */
