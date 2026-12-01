/* ============ SECURITY START ============ */
// Connection credentials and destinations belong to this device, never exports or sync.
const RVT_DEVICE_SETTINGS=['apiKey','syncUrl','syncKey','autoSync','notionBridgeUrl','notionBridgeKey','webhook','youTubeAudio'];
function rvtGasURL(value){
  let url;try{url=new URL(String(value||'').trim());}catch(_){throw Error('GASの /exec URLを設定してください。');}
  if(url.protocol!=='https:'||url.hostname!=='script.google.com'||url.port||url.username||url.password||!/^\/macros\/s\/[A-Za-z0-9_-]+\/exec$/.test(url.pathname)||url.search||url.hash||/[?#]/.test(url.href))throw Error('GASの /exec URLを設定してください。');
  return url.href;
}
function rvtDeviceSettings(settings){
  const result={};for(const key of RVT_DEVICE_SETTINGS)if(Object.prototype.hasOwnProperty.call(settings||{},key))result[key]=settings[key];return result;
}
function rvtKeepDeviceSettings(incoming,local){
  const settings={};
  for(const [key,value] of Object.entries(incoming||{}))if(key!=='__proto__'&&!RVT_DEVICE_SETTINGS.includes(key))settings[key]=value;
  return Object.assign(settings,rvtDeviceSettings(local));
}
function rvtPublicData(source){
  const copy=JSON.parse(JSON.stringify(source));copy.settings=rvtKeepDeviceSettings(copy.settings,{});return copy;
}
function rvtReadStoredData(storage,key,normalize,makeSeed){
  const raw=storage.getItem(key);
  try{return {data:normalize(raw?JSON.parse(raw,(key,value)=>key==='__proto__'?undefined:value)||makeSeed():makeSeed()),recoveryKey:''};}
  catch(error){
    if(!raw)throw error;
    const recoveryKey=key+'_recovery_'+Date.now();
    // If the recovery copy cannot be saved, stop startup rather than overwrite the original.
    storage.setItem(recoveryKey,raw);
    return {data:normalize(makeSeed()),recoveryKey};
  }
}
function rvtPrepareRestore(raw,current){
  if(!raw||typeof raw!=='object'||Array.isArray(raw)||!Array.isArray(raw.routines))throw Error('バックアップの形式を確認してください。');
  const next=normalizeData(raw);next.settings=rvtKeepDeviceSettings(next.settings,current.settings);return next;
}
function rvtSyncFromHash(hash,settings){
  if(!hash.startsWith('#sync='))return false;
  const parts=decodeURIComponent(hash.slice(6)).split('|');
  if(parts.length!==2||!parts[1].trim())throw Error('同期設定リンクの形式を確認してください。');
  const url=rvtGasURL(parts[0]),key=parts[1].trim();
  if(settings.syncKey&&(settings.syncUrl!==url||settings.syncKey!==key))throw Error('既存の同期設定はリンクから変更できません。設定画面で変更してください。');
  settings.syncUrl=url;settings.syncKey=key;settings.autoSync=true;return true;
}
/* ============ SECURITY END ============ */
