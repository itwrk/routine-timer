/* ============ OpenAI shared key ============ */
function getOpenAIKey(){return String(D.settings.apiKey||'').trim();}
function setOpenAIKey(value){
  const key=String(value||'').trim();
  if(key.startsWith('sk-ant-'))throw Error('OpenAIで発行したAPIキーを入力してください。');
  apiUsagePreserveLocal();
  const next=Object.assign({},D,{settings:Object.assign({},D.settings,{apiKey:key})});
  localStorage.setItem(KEY,JSON.stringify(next));
  D.settings.apiKey=key;
  for(const id of ['setApiKey','memApiKey']){const el=document.getElementById(id);if(el)el.value=key;}
}
function migrateOpenAIKey(){
  const legacy=localStorage.getItem('rvt_memory_openai_key_v1')||'',current=getOpenAIKey();
  if(legacy||current.startsWith('sk-ant-')){
    setOpenAIKey(current&&!current.startsWith('sk-ant-')?current:legacy&&!legacy.startsWith('sk-ant-')?legacy:'');
    localStorage.removeItem('rvt_memory_openai_key_v1');
  }
}
try{migrateOpenAIKey();}catch(_){/* Keep the old key if browser storage is unavailable. */}
/* ============ AI (OpenAI API) ============ */
function aiErrorMessage(error){
  let text=String(error&&error.message||'不明なエラー'),key=getOpenAIKey();
  if(key)text=text.split(key).join('[非表示]');
  return text.replace(/sk-[A-Za-z0-9_-]+/g,'[非表示]').slice(0,220);
}
async function aiRequest(prompt,maxTokens=600,system='',options={}){
  const key=getOpenAIKey();
  if(!key){toast('⚠️ 設定画面でOpenAI APIキーを入力してね');showScreen('scr-set');throw new Error('nokey');}
  let res;
  try{
    res=await fetch('https://api.openai.com/v1/responses',{
      method:'POST',
      headers:{'Content-Type':'application/json',Authorization:'Bearer '+key},
      body:JSON.stringify({model:'gpt-6.1-sol',reasoning:{effort:'low'},max_output_tokens:Math.max(2048,maxTokens*2),store:false,...(system?{instructions:system}:{}),...(options.format?{text:{format:options.format}}:{}),input:prompt}),
      ...(options.signal?{signal:options.signal}:{})
    });
  }catch(error){if(error&&error.name==='AbortError')throw error;throw new Error('OpenAI APIに通信できません。ネット接続を確認し、アプリ内ブラウザの場合はSafariやChromeでも試してください。');}
  if(!res.ok){
    let detail='';
    try{const body=await res.json();detail=String(body.error&&body.error.message||'').split(key).join('[非表示]');}catch(_){}
    const hint=({401:'APIキーが無効です。',403:'このキーではAPIを利用できません。',429:'利用上限に達しました。少し待ってから再試行してください。',503:'OpenAIが混み合っています。少し待ってから再試行してください。'})[res.status]||'OpenAI APIがリクエストを受け付けませんでした。';
    throw new Error(`HTTP ${res.status}: ${hint}${detail?' '+detail:''}`);
  }
  const data=await res.json();
  if(data.usage||data.status==='completed'||data.status==='incomplete')apiUsageRecord('text',apiUsageTextCost(data,prompt,system));
  if(data.status==='incomplete'||data.error)throw Error('文章を最後まで生成できませんでした。もう一度試してください。');
  const text=(data.output||[]).filter(b=>b.type==='message').flatMap(b=>b.content||[]).filter(b=>b.type==='output_text').map(b=>b.text).join('\n');
  if(!text.trim())throw new Error('OpenAIからテキストが返りませんでした。もう一度試してください。');
  return text;
}
async function copyAiKey(){
  const input=document.getElementById('setApiKey'),key=input.value.trim();
  const status=document.getElementById('aiConnectionStatus');
  if(!key){status.textContent='⚠️ コピーするAPIキーがありません。';return;}
  let copied=false;
  if(navigator.clipboard&&navigator.clipboard.writeText){
    try{await navigator.clipboard.writeText(key);copied=true;}catch(_){}
  }
  if(!copied){
    const previousType=input.type;
    try{
      input.type='text';input.focus();input.select();input.setSelectionRange(0,input.value.length);
      copied=document.execCommand('copy');
    }catch(_){}
    finally{input.type=previousType;input.blur();}
  }
  status.textContent=copied?'📋 APIキーをコピーしました。別ブラウザのAPIキー欄に貼り付けてください。':'⚠️ このブラウザではコピーできません。';
}
async function testAiConnection(btn){
  if(btn.disabled)return;
  const status=document.getElementById('aiConnectionStatus');
  if(saveSettings()===false){status.textContent='⚠️ 設定を保存できませんでした。入力内容を確認してください。';return;}
  btn.disabled=true;status.textContent='OpenAIに接続しています…';
  try{
    await aiRequest('接続テストです。OKとだけ返してください。',32);
    status.textContent='✅ 接続成功。APIキーをこのブラウザに保存しました。AI生成を使えます。';
  }catch(e){status.textContent=e.message==='nokey'?'⚠️ APIキーを入力してください。':'⚠️ '+aiErrorMessage(e);}
  finally{btn.disabled=false;}
}
async function aiCall(prompt){
  const text=await aiRequest(prompt);
  const clean=text.replace(/```json|```/g,'').trim();
  return JSON.parse(clean);
}
function toneText(){return (D.settings.aiTone||'').trim()||'明るく元気で、聞くとやる気が出るトーン。ADHD当事者に寄り添う短い日本語。';}
async function aiStepTexts(btn,routineName,step){
  btn.classList.add('busy');btn.textContent='🤖 生成中…';
  try{
    const arr=await aiCall(`あなたはルーチン実行支援アプリの読み上げテキスト作成係です。
ルーチン「${routineName}」のステップ「${step.name}」(${step.sec}秒)のために、実行中に音声で読み上げるモチベーションテキストを3つ作ってください。
トーン指示: ${toneText()}
条件: 各40〜70文字程度。絵文字なし。読み上げて自然な日本語。
出力はJSON配列のみ（例: ["...","...","..."]）。他の文字は一切出力しない。`);
    let n=0;for(const t of arr)if(typeof t==='string'&&!step.texts.includes(t)){step.texts.push(t);n++;}
    syncShared(step);save();renderSteps();toast(`🤖 ${n}件追加しました`);sfxDone();burst();
  }catch(e){if(e.message!=='nokey')toast('⚠️ '+aiErrorMessage(e));}
  btn.classList.remove('busy');btn.textContent='🤖 AI生成';
}
async function aiHitokoto(btn){
  btn.classList.add('busy');btn.textContent='🤖 生成中…';
  try{
    const arr=await aiCall(`ルーチン実行支援アプリの「今日のひとこと」プール（どのルーチンでもランダムに読み上げられる汎用テキスト）に入れる文を3つ作ってください。
トーン指示: ${toneText()}
既存の例: ${JSON.stringify(D.hitokoto.slice(0,5))}
条件: 各30〜60文字。既存と重複しない。豆知識・励まし・行動科学ネタなど。読み上げて自然な日本語。絵文字なし。
出力はJSON配列のみ。他の文字は一切出力しない。`);
    let n=0;for(const t of arr)if(typeof t==='string'&&!D.hitokoto.includes(t)){D.hitokoto.push(t);n++;}
    save();renderHome();toast(`🤖 ${n}件追加しました`);sfxDone();burst();
  }catch(e){if(e.message!=='nokey')toast('⚠️ '+aiErrorMessage(e));}
  btn.classList.remove('busy');btn.textContent='🤖 AIで追加';
}
