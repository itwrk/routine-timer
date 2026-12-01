/* ============ API USAGE START ============ */
// USD per 1M tokens, checked 2026-11-08: https://developers.openai.com/api/docs/pricing
// Store costs at generation time, not prompts, audio, API keys or key fingerprints.
let apiUsageWriter='',apiUsageSelectedMonth='',apiUsageWarning='';
function apiUsageMonthKey(at=Date.now()){
  return new Date(Number(at)+9*60*60*1000).toISOString().slice(0,7);
}
function apiUsageMerge(...collections){
  const map=new Map(),integer=v=>Number.isSafeInteger(v)&&v>=0;
  for(const collection of collections)for(const row of Array.isArray(collection)?collection:[]){
    if(!row||typeof row.id!=='string'||!/^[a-zA-Z0-9_:.-]{1,120}$/.test(row.id)||!/^\d{4}-(0[1-9]|1[0-2])$/.test(row.month)||!['text','audio'].includes(row.kind)||!row.id.endsWith(':'+row.month+':'+row.kind))continue;
    if(!integer(row.nanoUsd)||!integer(row.calls)||row.calls<1||!integer(row.estimated)||row.estimated>row.calls||!Number.isFinite(row.firstAt)||row.firstAt<=0||!Number.isFinite(row.updatedAt)||row.updatedAt<row.firstAt)continue;
    const next={id:row.id,month:row.month,kind:row.kind,nanoUsd:row.nanoUsd,calls:row.calls,estimated:row.estimated,firstAt:row.firstAt,updatedAt:row.updatedAt},previous=map.get(row.id);
    // Each page writes only its own cumulative buckets. Max merges are idempotent
    // across devices, repeated syncs and clocks that disagree.
    if(previous)for(const key of ['nanoUsd','calls','estimated','updatedAt'])next[key]=Math.max(previous[key],next[key]);
    if(previous)next.firstAt=Math.min(previous.firstAt,next.firstAt);
    map.set(next.id,next);
  }
  return [...map.values()].sort((a,b)=>a.id.localeCompare(b.id));
}
function apiUsageReadLocal(){
  try{return apiUsageMerge(JSON.parse(localStorage.getItem(KEY)||'{}').apiUsage);}catch(e){return [];}
}
function apiUsagePreserveLocal(){D.apiUsage=apiUsageMerge(D.apiUsage,apiUsageReadLocal());}
function apiUsageRecord(kind,cost,at=Date.now()){
  if(!cost||!Number.isFinite(cost.usd)||cost.usd<0||!['text','audio'].includes(kind))return;
  try{
    apiUsagePreserveLocal();
    if(!apiUsageWriter)apiUsageWriter=globalThis.crypto?.randomUUID?.()||Date.now().toString(36)+'-'+Math.random().toString(36).slice(2)+'-'+Math.random().toString(36).slice(2);
    const month=apiUsageMonthKey(at),id=apiUsageWriter+':'+month+':'+kind;
    let row=D.apiUsage.find(row=>row.id===id);
    if(!row){row={id,month,kind,nanoUsd:0,calls:0,estimated:0,firstAt:at,updatedAt:at};D.apiUsage.push(row);}
    row.nanoUsd+=Math.round(cost.usd*1e9);row.calls++;row.estimated+=cost.estimated?1:0;row.updatedAt=Math.max(row.updatedAt,at);
    save();apiUsageWarning='';
  }catch(e){apiUsageWarning='利用額の記録を保存できませんでした。端末の空き容量を確認してください。';}
  // Accounting must never interrupt a paid result or start another API request.
  try{renderApiUsage();}catch(e){}
}
function apiUsageHasCount(value){return typeof value==='number'&&Number.isFinite(value)&&value>=0;}
function apiUsageTextTokens(text){
  // Fallback only: roughly one token per non-ASCII character, four ASCII chars/token.
  let ascii=0,other=0;for(const char of String(text||'')){if(char.codePointAt(0)<128)ascii++;else other++;}
  return Math.ceil(ascii/4+other);
}
function apiUsageTextCost(data,prompt='',instructions=''){
  const u=data.usage||{},has=apiUsageHasCount;
  const output=(data.output||[]).filter(item=>item.type==='message').flatMap(item=>item.content||[]).filter(item=>item.type==='output_text').map(item=>item.text).join('\n');
  const input=has(u.input_tokens)?u.input_tokens:apiUsageTextTokens(prompt+'\n'+instructions)+16,out=has(u.output_tokens)?u.output_tokens:apiUsageTextTokens(output);
  const details=u.input_tokens_details||{},writes=details.cache_write_tokens_details||{},cached=Math.min(input,has(details.cached_tokens)?details.cached_tokens:0),long=input>272000;
  // Cache writes replace ordinary input charges; never add the total again.
  const write12=Math.min(input-cached,has(writes.ttl_12h_tokens)?writes.ttl_12h_tokens:0);
  const write30=Math.min(input-cached-write12,has(writes.ttl_30m_tokens)?writes.ttl_30m_tokens:has(details.cache_write_tokens)?Math.max(0,details.cache_write_tokens-write12):0),inputRate=long?4:2;
  const tier=({flex:.5,priority:2,fast:2,ultrafast:6})[data.service_tier]||1;
  return {usd:((input-cached-write30-write12)*inputRate+cached*(long?.2:.1)+write30*inputRate*1.25+write12*inputRate*2.5+out*(long?15:10))*tier/1e6,estimated:!has(u.input_tokens)||!has(u.output_tokens)};
}
function apiUsageAudioCost(model,text,instructions,seconds,usage){
  const has=apiUsageHasCount,tokens=apiUsageTextTokens;
  if(model==='tts-1'||model==='tts-1-hd')return {usd:Array.from(text).length*(model==='tts-1'?15:30)/1e6,estimated:false};
  if(model==='gpt-4o-mini-tts'||model==='gpt-4o-mini-tts-2025-12-15')return {usd:(tokens(text+'\n'+instructions)*.6+Math.ceil(seconds*20)*12)/1e6,estimated:true};
  if(!['gpt-realtime-2.1-mini','gpt-realtime-mini','gpt-realtime-2.1','gpt-realtime-2','gpt-realtime-1.5','gpt-realtime'].includes(model))return null;
  const mini=model.includes('mini'),modern=model==='gpt-realtime-2.1'||model==='gpt-realtime-2';
  const u=usage||{},i=u.input_token_details||{},o=u.output_token_details||{},c=i.cached_tokens_details||{};
  const ia=has(i.audio_tokens)?i.audio_tokens:0,ii=has(i.image_tokens)?i.image_tokens:0;
  const it=has(i.text_tokens)?i.text_tokens:has(u.input_tokens)?Math.max(0,u.input_tokens-ia-ii):tokens(text+'\n'+instructions)+16;
  // Realtime fallback: one output audio token per 50ms. The TTS heuristic above
  // uses the same duration ratio, but is always labelled estimated.
  const oa=has(o.audio_tokens)?o.audio_tokens:Math.ceil(Math.max(0,seconds)*20);
  const ot=has(o.text_tokens)?o.text_tokens:has(u.output_tokens)?Math.max(0,u.output_tokens-oa):seconds>0?tokens(text):0;
  const ct=Math.min(it,has(c.text_tokens)?c.text_tokens:has(i.cached_tokens)&&!ia&&!ii?i.cached_tokens:0),ca=Math.min(ia,has(c.audio_tokens)?c.audio_tokens:0),ci=Math.min(ii,has(c.image_tokens)?c.image_tokens:0);
  const usd=((it-ct)*(mini?.6:4)+ct*(mini?.06:.4)+(ia-ca)*(mini?10:32)+ca*(mini?.3:.4)+(ii-ci)*(mini?.8:5)+ci*(mini?.08:.5)+ot*(mini?2.4:modern?24:16)+oa*(mini?20:64))/1e6;
  return {usd,estimated:!has(i.text_tokens)||!has(o.text_tokens)||!has(o.audio_tokens)};
}
function apiUsageTrackAudio(model,text,instructions,seconds,usage){
  apiUsageRecord('audio',apiUsageAudioCost(model,text,instructions,seconds,usage));
}
function renderApiUsage(month){
  const select=document.getElementById('apiUsageMonth');if(!select)return;
  apiUsagePreserveLocal();if(month)apiUsageSelectedMonth=month;
  const current=apiUsageMonthKey(),months=[...new Set([current,...D.apiUsage.map(row=>row.month)])].sort().reverse();
  if(apiUsageSelectedMonth&&!months.includes(apiUsageSelectedMonth))apiUsageSelectedMonth='';
  const selected=apiUsageSelectedMonth||current,rows=D.apiUsage.filter(row=>row.month===selected),sum=kind=>rows.filter(row=>!kind||row.kind===kind).reduce((n,row)=>n+row.nanoUsd,0)/1e9;
  select.innerHTML=months.map(value=>`<option value="${value}">${value.replace('-','年')}月${value===current?'（今月）':''}</option>`).join('');select.value=selected;
  const money=value=>'$'+value.toLocaleString('en-US',{minimumFractionDigits:4,maximumFractionDigits:value>0&&value<.0001?6:4});
  document.getElementById('apiUsageTotal').textContent='約 '+money(sum())+' USD';
  const calls=rows.reduce((n,row)=>n+row.calls,0),estimated=rows.reduce((n,row)=>n+row.estimated,0);
  document.getElementById('apiUsageBreakdown').textContent=`文章 ${money(sum('text'))} ／ 音声 ${money(sum('audio'))} · ${calls}件${estimated?`（うち${estimated}件は使用量を推定）`:''}`;
  document.getElementById('apiUsageNotice').textContent=apiUsageWarning||(!calls?'この月の利用記録はまだありません。':'保存した音声の再利用・再生では増えません。');
}
/* ============ API USAGE END ============ */
