/* ============ PERSONAL INSIGHTS ============ */
function timeBandFromTime(time){const raw=String(time||''),match=raw.match(/^(\d{1,2}):/);if(!match)return null;const h=Number(match[1]);if(h<5)return'深夜';if(h<11)return'朝';if(h<17)return'昼〜午後';if(h<22)return'夕方〜夜';return'深夜';}
function median(values){const list=values.map(Number).filter(Number.isFinite).sort((a,b)=>a-b);if(!list.length)return 0;const i=Math.floor(list.length/2);return list.length%2?list[i]:(list[i-1]+list[i])/2;}
function insightTimeBand(stamp){const d=new Date(Number(stamp)||0);return Number.isFinite(d.getTime())?timeBandFromTime(`${d.getHours()}:00`):null;}
function insightTopCount(values){const counts=new Map();for(const value of values)if(value)counts.set(value,(counts.get(value)||0)+1);return[...counts.entries()].sort((a,b)=>b[1]-a[1]||String(a[0]).localeCompare(String(b[0])))[0]||null;}
function insightRecent(arr,stampOf,cutoff){return liveLogs(arr).filter(item=>(Number(stampOf(item))||0)>=cutoff);}
function insightLongestDateStreak(keys){
  const sorted=[...new Set(keys.filter(Boolean))].sort(),set=new Set(sorted);let best=0;
  for(const key of sorted){const d=new Date(`${key}T12:00:00`);d.setDate(d.getDate()-1);if(set.has(localDateKey(d)))continue;let n=0,cur=new Date(`${key}T12:00:00`);while(set.has(localDateKey(cur))){n++;cur.setDate(cur.getDate()+1);}best=Math.max(best,n);}
  return best;
}
function buildPersonalInsights(){
  const now=Date.now(),cutoff=now-30*24*60*60*1000,insights=[];
  const add=(score,category,icon,copy,evidence)=>insights.push({score,category,icon,copy,evidence});
  const runs=insightRecent(D.routineRunLogs,x=>x.endedAt,cutoff).sort((a,b)=>b.endedAt-a.endedAt),completed=runs.filter(x=>x.status==='completed'),interrupted=runs.filter(x=>x.status==='interrupted');
  if(completed.length>=2){
    const topBand=insightTopCount(completed.map(x=>insightTimeBand(x.endedAt)));
    if(topBand)add(96,'動きやすい時間','🕒',`最近は「${topBand[0]}」の完了が多め。大事なルーチンの開始候補にしてみて。`,`直近30日・完了 ${topBand[1]} / ${completed.length}件`);
    const topRoutine=insightTopCount(completed.map(x=>x.routineName));
    if(topRoutine)add(84,'得意な入口','🎯',`「${topRoutine[0]}」が最近いちばん実行されてる。迷った日は、この慣れた入口から勢いを作れそう。`,`直近30日・${topRoutine[1]}回完了`);
  }
  if(runs.length>=2){
    const full=completed.filter(x=>x.total>0&&x.done>=x.total).length,partial=completed.length-full;
    if(interrupted.length)add(91,'中断もデータ','🌱',`途中で止まった記録も${interrupted.length}回残せてる。ゼロ扱いにせず、「どこまで行けたか」を次の入口に使おう。`,`完了 ${completed.length}回・中断 ${interrupted.length}回`);
    else if(partial)add(81,'部分完了も前進','🧩',`全部できない日も、${partial}回は途中まで進めてる。完璧より「1ステップ進む」が機能しているかも。`,`全ステップ完了 ${full}回・部分完了 ${partial}回`);
    else add(78,'完走の流れ','🏁',`最近のルーチン記録はすべて完了まで到達。今の手順や時間帯は相性がよさそう。`,`直近30日・${completed.length} / ${runs.length}回完了`);
  }
  const supports=insightRecent(D.journeyLogs,x=>x.updatedAt||x.at,cutoff).filter(x=>x.type==='support'&&['micro','start','postpone'].includes(x.choice));
  if(supports.length){const returned=supports.filter(x=>x.returnedAt).length,finished=supports.filter(x=>x.completedAt).length;add(93,'重い日の戻り方','🛟',returned?`「重い」と感じたあとも${returned}回は行動へ戻れてる。10秒や最初の1個を、正式な攻略法として使ってよさそう。`:finished?`「重い」と感じたところから${finished}回、完了まで行けてる。重いまま小さく始めるのが使えそう。`:'重さに気づいてサポートを開けてる。次は「最初の1個」だけ選べば十分。',`サポート ${supports.length}件・再開 ${returned}件・完了 ${finished}件`);}
  const stepMap=new Map();for(const log of completed)for(const s of Array.isArray(log.stepTimes)?log.stepTimes:[]){if(!s.name||s.outcome==='skipped'||!(Number(s.actualSec)>=0)||!(Number(s.plannedSec)>0))continue;const list=stepMap.get(s.name)||[];list.push(s);stepMap.set(s.name,list);}
  const stepStats=[...stepMap.entries()].filter(([,list])=>list.length>=3).map(([name,list])=>({name,list,actual:median(list.map(x=>x.actualSec)),planned:median(list.map(x=>x.plannedSec))})).filter(x=>x.planned>0);
  const quickStep=stepStats.filter(x=>x.actual<x.planned*.75).sort((a,b)=>(a.actual/a.planned)-(b.actual/b.planned))[0];
  const longStep=stepStats.filter(x=>x.actual>x.planned*1.35).sort((a,b)=>(b.actual/b.planned)-(a.actual/a.planned))[0];
  if(quickStep)add(88,'時間の見積もり','⚡',`「${quickStep.name}」は予定より短く終わる傾向。始める前の想像ほど長くない、と入口で思い出して。`,`中央値 ${Math.round(quickStep.actual)}秒 / 予定${Math.round(quickStep.planned)}秒・${quickStep.list.length}件`);
  else if(longStep)add(86,'時間の見積もり','⏳',`「${longStep.name}」は予定より時間がかかる傾向。失敗ではなく、設定時間を少し長くすると焦りにくそう。`,`中央値 ${Math.round(longStep.actual)}秒 / 予定${Math.round(longStep.planned)}秒・${longStep.list.length}件`);
  const habitUnique=new Map();for(const log of insightRecent(D.habitLogs,activityLogStamp,cutoff)){const key=`${log.habitId||log.habitName}:${log.date||activityLogStamp(log)}:${log.slot||'once'}`,prev=habitUnique.get(key);if(!prev||activityLogStamp(log)>activityLogStamp(prev))habitUnique.set(key,log);}
  const habitLogs=[...habitUnique.values()],habitGroups=new Map();for(const log of habitLogs){const key=log.habitId||`name:${log.habitName}`,group=habitGroups.get(key)||{id:log.habitId||'',name:log.habitName||'削除済みの項目',logs:[]};group.logs.push(log);habitGroups.set(key,group);}
  const habitTop=[...habitGroups.values()].sort((a,b)=>b.logs.length-a.logs.length)[0];
  if(habitTop){const streak=insightLongestDateStreak(habitTop.logs.map(x=>x.date)),habit=D.habits.find(x=>x.id===habitTop.id);let scheduled=0;if(habit){for(const date of trackerDates(30))if(habitScheduledOnDate(habit,date,habitTrackerStartKey(habit,habitTop.logs)))scheduled++;}add(82,'続いているチェック','✅',`「${habitTop.name}」が最近いちばん積み上がってる。この前後に新しい習慣を置くと、つなげやすいかも。`,`直近30日・${habitTop.logs.length}${scheduled?` / 対象${scheduled}日`:'回'}${streak>1?`・最長${streak}日連続`:''}`);}
  const moods=insightRecent(D.moodLogs,x=>x.createdAt,cutoff),topMood=insightTopCount(moods.map(x=>`${x.emoji||'🌡️'} ${x.label||'気分'}`));
  if(topMood&&moods.length>=3)add(76,'気分の傾向','🌡️',`最近いちばん多い気分記録は「${topMood[0]}」。良し悪しを決めず、この状態の日に動けた方法を探す材料にしよう。`,`気分記録 ${topMood[1]} / ${moods.length}件`);
  const moodByActivity=new Map();for(const mood of moods){if(!mood.previousActivity)continue;const list=moodByActivity.get(mood.previousActivity)||[];list.push(mood);moodByActivity.set(mood.previousActivity,list);}
  const activityPattern=[...moodByActivity.entries()].filter(([,list])=>list.length>=3).map(([id,list])=>({id,list,top:insightTopCount(list.map(x=>`${x.emoji||'🌡️'} ${x.label||'気分'}`))})).sort((a,b)=>b.list.length-a.list.length)[0];
  if(activityPattern&&activityPattern.top)add(83,'行動と気分','🔗',`「${moodActivityLabel(activityPattern.id)}」のあとは「${activityPattern.top[0]}」の記録が多め。因果ではなく、次に観察したい組み合わせ。`,`同じ直前行動の記録 ${activityPattern.list.length}件`);
  const boredom=insightRecent(D.boredomLogs,x=>x.endedAt,cutoff);
  if(boredom.length){const best=Math.max(...boredom.map(x=>Number(x.completedSec)||0)),clears=boredom.filter(x=>x.completed&&x.completedSec>=x.targetSec).length,high=boredom.filter(x=>x.discomfort>=6||x.urge>=6).length,labels=boredom.reduce((sum,x)=>sum+(Array.isArray(x.labels)?x.labels.length:0),0);add(90,'退屈との同席','🧠',high?`不快感や逃げたい衝動が強い回も、その場にいた秒数を残せてる。「楽にならなくても続けた」が攻略実績。`:`退屈耐性の自己ベストは${boredomTime(best)}。次も不快感を消すより、その場にいる秒数を育てよう。`,`直近30日・${clears}/${boredom.length}回クリア・ラベリング${labels}回・自己ベスト ${boredomTime(best)}`);}
  const watches=insightRecent(D.stopwatchLogs,x=>x.endedAt,cutoff),watchTop=insightTopCount(watches.map(x=>x.label));
  if(watchTop){const total=watches.filter(x=>x.label===watchTop[0]).reduce((sum,x)=>sum+(Number(x.durationSec)||0),0);add(74,'集中の入口','⏱️',`「${watchTop[0]}」は1ボタン計測から始めることが多い。考える前に計測を押すのが入口として使えそう。`,`直近30日・${watchTop[1]}回・合計${quickTimerDurationLabel(total)}`);}
  const notes=insightRecent(D.personalNotes,x=>x.createdAt,cutoff);
  if(notes.length>=3){const noteBand=insightTopCount(notes.map(x=>insightTimeBand(x.createdAt)));add(68,'記録しやすい時間','📝',`「${noteBand[0]}」は考えを言葉にしやすい時間かも。迷いや詰まりも、この時間に1行だけ書くと整理材料が増える。`,`直近30日・メモ ${noteBand[1]} / ${notes.length}件`);}
  const activeDates=new Set();for(const x of completed)activeDates.add(localDateKey(new Date(x.endedAt)));for(const x of habitLogs)if(x.date)activeDates.add(x.date);for(const x of watches)activeDates.add(localDateKey(new Date(x.endedAt)));
  if(activeDates.size)add(64,'最近の積み上げ','🗓️',`最近30日で${activeDates.size}日、何かしらの行動記録がある。空白を責めるより、記録がある日の条件を再利用しよう。`,`ルーチン・チェック・計測の記録日 ${activeDates.size}日`);
  if(!insights.length)add(1,'観察スタート','🔎','まだ決めつけないで観察中。完了・チェック・気分などが少し増えると、ここに攻略パターンが育つよ。','小さな記録も分析に使います');
  return insights.sort((a,b)=>b.score-a.score).slice(0,6);
}
function renderInsights(){const el=document.getElementById('insights');if(!el)return;el.innerHTML=buildPersonalInsights().map(x=>`<div class="insight-item"><div class="insight-title"><span class="insight-icon">${esc(x.icon)}</span><span class="insight-label">${esc(x.category)}</span></div><div class="insight-copy">${esc(x.copy)}</div><div class="insight-evidence">🔎 ${esc(x.evidence)}</div></div>`).join('');}
