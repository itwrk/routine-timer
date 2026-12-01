/* ============ ☁️ 端末間同期 (GAS) ============ */
let pushTm=null;
let lastAutoPushHold='';
const syncPullConfirmations=new WeakMap();
function setSyncStatus(message,error=false){
  const el=document.getElementById('syncStatus');if(!el)return;
  el.textContent=message;el.style.color=error?'var(--pink)':'';
}
function scheduleAutoPush(){
  clearTimeout(pushTm);pushTm=null;
  if(!D.settings||!D.settings.autoSync||!(D.settings.syncUrl||'').trim())return;
  pushTm=setTimeout(()=>syncPush(true),4000);
}
function syncWouldRemoveDefinitions(local,remote){
  for(const key of ['routines','habits','todayTasks']){
    const localItems=new Map((Array.isArray(local[key])?local[key]:[]).filter(x=>x&&x.id).map(x=>[x.id,x]));
    for(const item of Array.isArray(remote[key])?remote[key]:[]){
      if(!item||!item.id)continue;
      const own=localItems.get(item.id);
      if(!own)return true;
      if(key==='routines'){
        const stepIds=new Set((Array.isArray(own.steps)?own.steps:[]).filter(x=>x&&x.id).map(x=>x.id));
        if((Array.isArray(item.steps)?item.steps:[]).some(x=>x&&x.id&&!stepIds.has(x.id)))return true;
      }
    }
  }
  return false;
}
async function syncPush(silent){
  if(silent&&!D.settings.autoSync)return;
  const url=(D.settings.syncUrl||'').trim(),key=(D.settings.syncKey||'').trim();
  if(!url){toast('⚠️ 設定で同期URLを入力してね');return;}
  let uploadStarted=false;
  try{
    // Do not overwrite a cloud copy that could not be checked, or remove definitions automatically.
    const pre=await fetch(rvtGasURL(url)+'?key='+encodeURIComponent(key));
    const pj=await pre.json();
    if(!pj||!pj.ok)throw Error('クラウドの確認に失敗しました');
    if(silent&&(!D.settings.autoSync||url!==(D.settings.syncUrl||'').trim()||key!==(D.settings.syncKey||'').trim()))return;
    if(pj.data){
      if(typeof pj.data!=='object'||Array.isArray(pj.data)||!Array.isArray(pj.data.routines))throw Error('同期データの形式を確認してください');
      if(silent&&syncWouldRemoveDefinitions(D,pj.data)){
        const message=`⚠️ 自動アップロードを保留しました。クラウドにはルーチン${pj.data.routines.length}件・習慣${(pj.data.habits||[]).length}件あり、この端末にない項目が含まれます。先に「今すぐ取得」で内容を確認してください。意図した削除は「今すぐアップロード」で反映できます。`;
        setSyncStatus(message,true);
        if(lastAutoPushHold!==message)toast('⚠️ クラウドの項目を消さないよう、自動アップロードを保留しました。設定で確認してください。');
        lastAutoPushHold=message;return;
      }
      mergeMealCollections(pj.data,D);D=normalizeData(D);localStorage.setItem(KEY,JSON.stringify(D));renderActiveDataScreen();
    }
    const payload=JSON.stringify({
      key,
      data:syncDataForCloud(),
      timelineFileName:'routine_timeline.csv',
      timelineCsv:buildChatGPTTimelineCsv()
    });
    if(payload.length>2*1024*1024&&!silent)toast('⚠️ データが大きくなっています（'+Math.round(payload.length/1048576)+'MB）');
    if(silent&&(!D.settings.autoSync||url!==(D.settings.syncUrl||'').trim()||key!==(D.settings.syncKey||'').trim()))return;
    uploadStarted=true;
    const res=await fetch(rvtGasURL(url),{method:'POST',headers:{'Content-Type':'text/plain'},body:payload});
    const j=await res.json();
    if(j.ok){lastAutoPushHold='';if(!silent){setSyncStatus(`☁️ アップロードしました：ルーチン${D.routines.length}件・習慣${D.habits.length}件。`);toast(j.timelineSaved?'☁️ データとCSVを更新しました':'☁️ アップロード完了');}}
    else{const message='⚠️ 同期エラー：'+(j.error||'不明');setSyncStatus(message,true);toast(message);}
  }catch(e){setSyncStatus(uploadStarted?'⚠️ アップロード結果を確認できません。通信を確認し、再取得する前に端末の内容を確認してください。':'⚠️ クラウドを確認できなかったため、アップロードしていません（URL・合言葉・通信・端末の保存容量を確認）。',true);if(!silent)toast('⚠️ アップロード失敗（URL/通信を確認）');}
}
function syncDataForCloud(){
  apiUsagePreserveLocal();
  const data=rvtPublicData(D);
  delete data.activeStopwatch;
  data.settings=Object.assign({},data.settings||{});
  delete data.settings.apiKey;
  delete data.settings.syncUrl;
  delete data.settings.syncKey;
  delete data.settings.autoSync;
  delete data.settings.notionBridgeUrl;
  delete data.settings.notionBridgeKey;
  delete data.settings.youTubeAudio;
  return data;
}
function applySyncPullData(remote,auto){
  if(!remote||typeof remote!=='object'||Array.isArray(remote)||!Array.isArray(remote.routines))throw Error('同期データの形式を確認してください');
  const remoteNewer=(remote.updatedAt||0)>(D.updatedAt||0);
  const localSync=rvtDeviceSettings(D.settings),localActiveStopwatch=D.activeStopwatch;
  // Prepare a copy; a failed browser-storage write must leave the current data intact.
  const local=JSON.parse(JSON.stringify(D)),incomingRemote=JSON.parse(JSON.stringify(remote));
  const base=auto&&!remoteNewer?local:incomingRemote,incoming=base===incomingRemote?local:incomingRemote;
  mergeMealCollections(incoming,base);
  const next=normalizeData(base);
  next.settings=rvtKeepDeviceSettings(next.settings,localSync);
  next.activeStopwatch=localActiveStopwatch;
  localStorage.setItem(KEY,JSON.stringify(next));
  D=next;
  stopMealWaitTimer();restoreMealState();renderActiveDataScreen();
  const message=`⬇️ 取得しました：ルーチン${D.routines.length}件・習慣${D.habits.length}件。ホームで確認できます。`;
  if(!auto)setSyncStatus(message);
  if(!auto||remoteNewer)toast(message);
}
async function syncPull(auto){
  if(auto&&!D.settings.autoSync)return;
  const url=(D.settings.syncUrl||'').trim(),key=(D.settings.syncKey||'').trim();
  if(!url){if(!auto)toast('⚠️ 設定で同期URLを入力してね');return;}
  try{
    const res=await fetch(rvtGasURL(url)+'?key='+encodeURIComponent(key));
    const j=await res.json();
    if(auto&&(!D.settings.autoSync||url!==(D.settings.syncUrl||'').trim()||key!==(D.settings.syncKey||'').trim()))return;
    if(!j||!j.ok){if(!auto){const message='⚠️ 取得エラー：'+(j?.error||'不明');setSyncStatus(message,true);toast(message);}return;}
    if(!j.data){if(!auto){setSyncStatus('☁️ クラウド側にまだデータがありません');toast('☁️ クラウド側にまだデータがありません');}return;}
    applySyncPullData(j.data,auto);
  }catch(e){if(!auto){setSyncStatus('⚠️ 取得失敗（URL・通信・端末の保存容量を確認）',true);toast('⚠️ 取得失敗（URL/通信を確認）');}}
}
async function syncPullSafe(btn){
  if(btn.dataset.syncPullBusy)return;
  const url=(D.settings.syncUrl||'').trim(),key=(D.settings.syncKey||'').trim();
  if(!url){toast('⚠️ 設定で同期URLを入力してね');return;}
  const pending=syncPullConfirmations.get(btn);
  const restore=()=>{
    syncPullConfirmations.delete(btn);
    try{applySyncPullData(pending.data,false);}catch(e){setSyncStatus('⚠️ 取得失敗（端末の保存容量を確認）',true);toast('⚠️ 取得失敗');}
  };
  // Confirm before any network wait, using the exact cloud snapshot the user was shown.
  if(btn.dataset.armed&&pending&&pending.url===url&&pending.key===key&&pending.localUpdatedAt===(D.updatedAt||0)){
    twoTap(btn,'もう一度で取得',restore,30000);return;
  }
  resetTwoTap(btn);syncPullConfirmations.delete(btn);
  const original=btn.innerHTML;btn.dataset.syncPullBusy='1';btn.disabled=true;btn.textContent='☁️ 確認中…';
  setSyncStatus('クラウドのデータを確認しています…');
  let j;
  try{
    const res=await fetch(rvtGasURL(url)+'?key='+encodeURIComponent(key));j=await res.json();
  }catch(e){setSyncStatus('⚠️ 取得失敗（URL/通信を確認）。端末のデータは変更していません。',true);return;}
  finally{btn.innerHTML=original;btn.disabled=false;delete btn.dataset.syncPullBusy;}
  if(url!==(D.settings.syncUrl||'').trim()||key!==(D.settings.syncKey||'').trim()){setSyncStatus('同期設定が変わりました。もう一度取得してください。',true);return;}
  if(!j||!j.ok||!j.data){setSyncStatus(j?.ok?'☁️ クラウド側にまだデータがありません':'⚠️ 取得エラー：'+(j?.error||'不明'),true);return;}
  if((j.data.updatedAt||0)<(D.updatedAt||0)){
    syncPullConfirmations.set(btn,{url,key,data:j.data,localUpdatedAt:D.updatedAt||0});
    setSyncStatus(`クラウドにはルーチン${(j.data.routines||[]).length}件・習慣${(j.data.habits||[]).length}件があります。この内容を取り込む場合は30秒以内にもう一度押してください。`);
    twoTap(btn,'⚠️ 古いです。もう一度で上書き',()=>{},30000);return;
  }
  try{applySyncPullData(j.data,false);}catch(e){setSyncStatus('⚠️ 取得失敗（端末の保存容量を確認）',true);toast('⚠️ 取得失敗');}
}
