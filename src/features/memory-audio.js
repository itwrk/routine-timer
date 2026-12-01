/* ============ MEMORY AUDIO ============ */
function memorySavePrefs() {
  try {
    localStorage.setItem(MEMORY_PREF_KEY, JSON.stringify(memoryPrefs));
  } catch (error) {
    memorySetStatus(memoryError(error));
  }
}
function memoryRenderModelOptions() {
  const select = document.getElementById('memModel');
  select.replaceChildren();
  for (const [api, label] of [
    ['realtime', 'Realtime'],
    ['speech', 'テキスト読み上げ（旧API）']
  ]) {
    const group = document.createElement('optgroup');
    group.label = label;
    for (const model of MEMORY_MODELS.filter((model) => model.api === api)) {
      const option = document.createElement('option');
      option.value = model.id;
      option.textContent =
        model.label + '｜' + model.delivery + (memoryModelSupportsTone(model.id) ? '・自由文OK' : '');
      group.appendChild(option);
    }
    select.appendChild(group);
  }
  select.value = memoryPrefs.model;
}
function memoryRenderVoiceOptions() {
  const select = document.getElementById('memVoice');
  const voices = memoryVoicesForModel(memoryPrefs.model);
  select.replaceChildren();
  for (const voice of voices) {
    const option = document.createElement('option');
    option.value = voice;
    option.textContent = memoryVoiceLabel(voice);
    select.appendChild(option);
  }
  select.value = memoryPrefs.voice;
  const model = memoryModelById(memoryPrefs.model);
  document.getElementById('memModelInfo').textContent =
    model.delivery + '。' + model.note + ' 選べる声は' + voices.length + '種類です。';
  document.getElementById('memVoiceInfo').textContent =
    memoryVoiceLabel(memoryPrefs.voice) +
    '。声質の説明は選ぶための目安です。モデル・言語・トーン指定で印象は変わります。';
  memoryRenderToneField();
}
function memoryRenderToneField() {
  const supported = memoryModelSupportsTone(memoryPrefs.model);
  document.getElementById('memToneField').hidden = !supported;
  document.getElementById('memTone').disabled = !supported;
}
function memoryTtsVoices() {
  try {
    return 'speechSynthesis' in window ? speechSynthesis.getVoices() : [];
  } catch (e) {
    return [];
  }
}
function memoryRenderTtsVoices() {
  const select = document.getElementById('memTtsVoice');
  if (!select) return;
  const auto = document.createElement('option');
  auto.value = '';
  auto.textContent = '自動（日本語）';
  select.replaceChildren(auto);
  const voices = [...memoryTtsVoices()].sort(
    (a, b) => Number(!a.lang.startsWith('ja')) - Number(!b.lang.startsWith('ja')) || a.name.localeCompare(b.name)
  );
  for (const voice of voices) {
    const option = document.createElement('option');
    option.value = voice.voiceURI;
    option.textContent = voice.name + '（' + voice.lang + '）';
    select.appendChild(option);
  }
  if (memoryPrefs.ttsVoiceURI && !voices.some((voice) => voice.voiceURI === memoryPrefs.ttsVoiceURI)) {
    const unavailable = document.createElement('option');
    unavailable.value = memoryPrefs.ttsVoiceURI;
    unavailable.textContent = '保存した声が利用できません（自動で再生）';
    select.appendChild(unavailable);
  }
  select.value = memoryPrefs.ttsVoiceURI;
}
function memoryRenderSettings() {
  memoryRenderModelOptions();
  memoryRenderVoiceOptions();
  memoryRenderTtsVoices();
  for (const [id, value] of Object.entries({
    memEngine: memoryPrefs.engine,
    memSpeedMode: memoryPrefs.fixed ? 'fixed' : 'cycle',
    memFixedRate: memoryPrefs.fixedRate,
    memGap: memoryPrefs.gap,
    memModel: memoryPrefs.model,
    memVoice: memoryPrefs.voice,
    memTone: memoryPrefs.tone,
    memEchoAmount: memoryPrefs.echoAmount,
    memReverbAmount: memoryPrefs.reverbAmount,
    memApiKey: getOpenAIKey()
  }))
    document.getElementById(id).value = value;
  memoryRenderControls();
}
function memoryRenderControls() {
  document.getElementById('memSpeed').textContent = (memoryPrefs.fixed ? '🔒 ' : '') + memoryRate().toFixed(1) + '×';
  document.getElementById('memLoop').textContent =
    'ループ ' + { off: 'OFF', infinite: '∞', 30: '30' }[memoryPrefs.loop];
  document.getElementById('memStudySpeed').textContent = (memoryPrefs.fixed ? '🔒 ' : '') + memoryRate().toFixed(1) + '×';
  document.getElementById('memStudyLoop').textContent = '🔁 ' + { off: 'OFF', infinite: '∞', 30: '30' }[memoryPrefs.loop];
  for (const [effect, name, control] of [['echo', 'エコー', 'Echo'], ['reverb', 'リバーブ', 'Reverb']]) {
    for (const id of ['mem' + control, 'memStudy' + control]) {
      const button = document.getElementById(id);
      button.textContent = name + ' ' + (memoryPrefs[effect] ? 'ON' : 'OFF');
      button.setAttribute('aria-pressed', String(memoryPrefs[effect]));
      button.disabled = memoryPrefs.engine === 'device';
    }
    document.getElementById('mem' + control + 'Amount').value = memoryPrefs[effect + 'Amount'];
    document.getElementById('mem' + control + 'Amount').disabled = !memoryPrefs[effect] || memoryPrefs.engine === 'device';
    document.getElementById('mem' + control + 'AmountLabel').textContent = Math.round(memoryPrefs[effect + 'Amount'] * 100) + '%';
  }
  document.getElementById('memGap').value = memoryPrefs.gap;
  memoryRenderGapPanels();
  memoryRenderBgmPanels();
}
function memoryRenderGapPanels() {
  const seconds = String(Math.round(memoryPrefs.gap * 10) / 10);
  for (const [panelId, buttonId, reading] of [['memGapPanel','memGapButton',false],['memStudyGapPanel','memStudyGap',true]]) {
    const panel = document.getElementById(panelId), button = document.getElementById(buttonId);
    if (!panel.dataset.ready) {
      panel.innerHTML = '<div class="mem-gap-head"><strong>1行後の無音時間</strong><button class="btn btn-g btn-sm" type="button" data-action-click="memoryToggleGapPanel-2d6ab9ec">閉じる</button></div>' +
        '<div class="mem-gap-presets">' + [0,1,2,3,5,10].map(value => `<button class="btn btn-g btn-sm" type="button" data-gap-preset="${value}" data-action-click="memorySetGap-a1bdf226" data-action-click-args="${actionArgs(value)}" aria-pressed="false">${value}秒</button>`).join('') + '</div>' +
        '<div class="mem-gap-adjust"><button class="btn btn-g btn-sm" type="button" data-action-click="memoryAdjustGap-f9cb2393" aria-label="無音時間を1秒短くする">−1秒</button><label>無音 <input type="number" min="0" max="60" step="0.1" inputmode="decimal" aria-label="1行後の無音時間（秒）" data-action-change="memorySetGap-49eeed11">秒</label><button class="btn btn-g btn-sm" type="button" data-action-click="memoryAdjustGap-4591897e" aria-label="無音時間を1秒長くする">＋1秒</button></div>' +
        '<p class="mem-help">1行を読み終えたあとの待ち時間です。空行があると、その行数分だけ長くなります。音声の再生成・追加のAPI料金は不要です。</p>';
      panel.onkeydown = event => {
        if (event.key === 'Escape') { event.preventDefault();memoryToggleGapPanel(false);button.focus({preventScroll:true}); }
      };
      panel.dataset.ready = 'true';
    }
    panel.hidden = !memoryState.gapPanelOpen || memoryState.readMode !== reading;
    panel.querySelector('input').value = memoryPrefs.gap;
    for (const preset of panel.querySelectorAll('[data-gap-preset]')) preset.setAttribute('aria-pressed',String(Number(preset.dataset.gapPreset) === memoryPrefs.gap));
    button.textContent = `無音 ${seconds}秒`;
    button.setAttribute('aria-label', `1行後の無音時間 ${seconds}秒を変更する`);
    button.setAttribute('aria-expanded', String(!panel.hidden));
  }
}
function memoryRenderBgmPanels() {
  const bgm = memoryState.bgm, active = !!bgm.source && bgm.context?.state === 'running';
  for (const [panelId,buttonId,reading] of [['memBgmPanel','memBgmButton',false],['memStudyBgmPanel','memStudyBgm',true]]) {
    const panel=document.getElementById(panelId),button=document.getElementById(buttonId);
    if (!panel.dataset.ready) {
      panel.innerHTML='<div class="mem-gap-head"><strong>暗記のBGM</strong><button class="btn btn-g btn-sm" type="button" data-action-click="memoryToggleBgmPanel-ee8ec973">閉じる</button></div>'+
        '<div class="mem-setting-grid"><label class="mem-wide">ループする曲<select data-bgm-track data-action-change="memoryChangeBgmTrack-b91c736a">'+MEMORY_BGM_TRACKS.map(track=>`<option value="${track.id}">${esc(track.name)}</option>`).join('')+'</select></label>'+
        '<label class="mem-wide">BGM音量 <output data-bgm-volume-label></output><input data-bgm-volume type="range" min="0" max="1" step="0.01" aria-label="BGM音量" data-action-input="memorySetBgmVolume-96181104"></label></div>'+
        '<button class="btn btn-g btn-sm" type="button" data-bgm-toggle data-action-click="memoryToggleBgm-f92b1de9">▶ BGMを再生</button><p class="mem-help" data-bgm-status role="status" aria-live="polite"></p>'+
        '<p class="mem-help">選んだ曲を繰り返し流します。ナレーション中は音量を下げます。停止ボタンで音声とBGMを止め、次の再生時にBGMも再開します。画面OFF中のBGMはiOSにより止まる場合があります。</p>'+
        '<details><summary class="mem-help">音源の出典・ライセンス</summary><p class="mem-help">同梱音源はすべてCC0です。'+MEMORY_BGM_TRACKS.map(track=>`<a href="${track.page}" target="_blank" rel="noopener">${esc(track.name.split(' · ')[0])} / ${esc(track.author)}</a>`).join('<br>')+'<br><a href="https://creativecommons.org/publicdomain/zero/1.0/" target="_blank" rel="noopener">CC0 1.0</a></p></details>';
      panel.dataset.ready='true';
      panel.onkeydown=event=>{if(event.key==='Escape'){event.preventDefault();memoryToggleBgmPanel(false);button.focus({preventScroll:true});}};
    }
    panel.hidden=!memoryState.bgmPanelOpen||memoryState.readMode!==reading;
    panel.querySelector('[data-bgm-track]').value=memoryPrefs.bgmTrack;
    panel.querySelector('[data-bgm-volume]').value=memoryPrefs.bgmVolume;
    panel.querySelector('[data-bgm-volume-label]').textContent=Math.round(memoryPrefs.bgmVolume*100)+'%';
    const toggle=panel.querySelector('[data-bgm-toggle]');
    toggle.textContent=bgm.requested?'■ BGMを止める':'▶ BGMを再生';toggle.setAttribute('aria-pressed',String(bgm.requested));
    panel.querySelector('[data-bgm-status]').textContent=bgm.error||(bgm.loading?'BGMを読み込んでいます…':active?'BGMをループ再生中です。':memoryPrefs.bgmEnabled?'BGMは待機中です。再生を押すと再開します。':'BGMはOFFです。');
    button.textContent=bgm.loading?'BGM 読込中':active?'BGM ON':memoryPrefs.bgmEnabled?'BGM 待機':'BGM OFF';
    button.setAttribute('aria-expanded',String(!panel.hidden));
  }
}
function memoryToggleBgmPanel(force) {
  memoryState.bgmPanelOpen=typeof force==='boolean'?force:!memoryState.bgmPanelOpen;
  if(memoryState.bgmPanelOpen){memoryState.gapPanelOpen=false;memoryRenderGapPanels();}
  memoryRenderBgmPanels();
  if(memoryState.bgmPanelOpen&&!memoryState.readMode)document.getElementById('memBgmPanel').scrollIntoView({block:'nearest'});
}
function memoryBgmDuck(ducked) {
  const bgm=memoryState.bgm;bgm.ducked=!!ducked;
  if(bgm.gain&&bgm.context)bgm.gain.gain.setTargetAtTime(memoryPrefs.bgmVolume*(bgm.ducked ? .4 : 1),bgm.context.currentTime,.08);
}
function memoryStopBgm() {
  const bgm=memoryState.bgm;bgm.serial++;bgm.requested=false;bgm.loading=false;
  if(bgm.controller){bgm.controller.abort();bgm.controller=null;}
  if(bgm.source){const source=bgm.source;bgm.source=null;source.onended=null;try{source.stop();source.disconnect();}catch(e){}}
  memoryRenderBgmPanels();
}
async function memoryStartBgm() {
  const bgm=memoryState.bgm;
  if(bgm.requested&&(bgm.source||bgm.loading)) {
    if(bgm.context?.state!=='running')try{await bgm.context.resume();}catch(e){}
    memoryRenderBgmPanels();return;
  }
  const track=MEMORY_BGM_TRACKS.find(t=>t.id===memoryPrefs.bgmTrack)||MEMORY_BGM_TRACKS[0],serial=++bgm.serial;
  bgm.requested=true;bgm.loading=true;bgm.error='';memoryRenderBgmPanels();
  try{
    // Create/resume in the tap handler, before fetching. This context only plays BGM.
    if(!document.getElementById('memAudio').paused)memoryUsePlaybackSession();else useMixedAudioSession();
    if(!bgm.context||bgm.context.state==='closed'){
      bgm.context=new (window.AudioContext||window.webkitAudioContext)();
      bgm.gain=bgm.context.createGain();bgm.gain.gain.value=memoryPrefs.bgmVolume;bgm.gain.connect(bgm.context.destination);
      bgm.context.addEventListener('statechange',()=>memoryRenderBgmPanels());
    }
    const context=bgm.context,resuming=Promise.race([context.resume().catch(()=>{}),new Promise(resolve=>setTimeout(resolve,3000))]);
    if(!bgm.buffer||bgm.bufferTrack!==track.id){
      const controller=new AbortController();bgm.controller=controller;
      const timeout=setTimeout(()=>controller.abort(),30000);
      let bytes;
      try{const response=await fetch(`assets/bgm/${track.id}.mp3`,{signal:controller.signal});if(!response.ok)throw Error('BGMを読み込めませんでした。ネット接続を確認してください。');bytes=await response.arrayBuffer();}
      finally{clearTimeout(timeout);}
      const buffer=await context.decodeAudioData(bytes);
      if(serial!==bgm.serial)return;
      bgm.buffer=buffer;bgm.bufferTrack=track.id;bgm.controller=null;
    }
    await resuming;if(serial!==bgm.serial)return;
    if(context.state!=='running')throw Error('BGMを開始できませんでした。もう一度「BGMを再生」を押してください。');
    const source=context.createBufferSource();source.buffer=bgm.buffer;source.loop=true;source.connect(bgm.gain);
    bgm.source=source;bgm.loading=false;
    memoryBgmDuck(memoryState.ttsSpeaking||!document.getElementById('memAudio').paused);
    source.onended=()=>{source.disconnect();if(bgm.source===source){bgm.source=null;bgm.requested=false;memoryRenderBgmPanels();}};
    source.start();memoryRenderBgmPanels();
  }catch(error){
    if(serial!==bgm.serial)return;
    bgm.requested=false;bgm.loading=false;bgm.error=error?.name==='AbortError'?'BGMの読込を中止しました。もう一度再生してください。':memoryError(error);
    memoryRenderBgmPanels();
  }
}
function memoryToggleBgm() {
  memoryPrefs.bgmEnabled=!memoryState.bgm.requested;memorySavePrefs();
  if(memoryPrefs.bgmEnabled)return memoryStartBgm();
  memoryStopBgm();
}
function memoryChangeBgmTrack(id) {
  const resume=memoryState.bgm.requested;
  memoryStopBgm();memoryPrefs.bgmTrack=MEMORY_BGM_TRACKS.some(track=>track.id===id)?id:MEMORY_BGM_TRACKS[0].id;
  memorySavePrefs();memoryRenderBgmPanels();if(resume)return memoryStartBgm();
}
function memorySetBgmVolume(value) {
  const volume=Number(value);if(!Number.isFinite(volume))return;
  memoryPrefs.bgmVolume=Math.min(1,Math.max(0,volume));memorySavePrefs();memoryBgmDuck(memoryState.bgm.ducked);memoryRenderBgmPanels();
}
function memoryToggleGapPanel(force) {
  memoryState.gapPanelOpen = typeof force === 'boolean' ? force : !memoryState.gapPanelOpen;
  if (memoryState.gapPanelOpen) { memoryState.bgmPanelOpen = false;memoryRenderBgmPanels(); }
  memoryRenderGapPanels();
  if (memoryState.gapPanelOpen && !memoryState.readMode) document.getElementById('memGapPanel').scrollIntoView({block:'nearest'});
}
async function memorySetGap(value) {
  const number = Number(value);
  if (String(value).trim() === '' || !Number.isFinite(number) || number < 0 || number > 60) {
    memoryRenderGapPanels();toast('無音時間は0〜60秒で入力してください。');return;
  }
  const gap = Math.round(number * 10) / 10;
  if (gap === memoryPrefs.gap) { memoryRenderControls();return; }
  if (memoryPrefs.engine === 'device') {
    memoryPrefs.gap = gap;memorySavePrefs();memoryRenderControls();
    memorySetStatus(`1行後の無音を${gap}秒にしました。端末TTSは次の読み上げ区切りから反映します。`);
    return;
  }
  return memoryChangePlaybackSettings({gap});
}
function memoryAdjustGap(amount) { return memorySetGap(Math.min(60, Math.max(0, memoryPrefs.gap + amount))); }
function memoryWaveTimeline(plan, clips) {
  const rate = plan.prefs.fixed ? plan.prefs.fixedRate : plan.prefs.speed;
  let frames = 0;
  return clips.map((clip, i) => {
    if (i) frames += Math.round(24000 * plan.prefs.gap * rate * (plan.segments[i].line - plan.segments[i-1].line));
    const start = frames / 24000;
    frames += clip.pcm.size / 2;
    return {start, end:frames / 24000};
  });
}
function memoryEchoPosition(previous, next, position) {
  const duration = prepared => (prepared.blob.size - 44) / 48000,
    previousPass = duration(previous) / (previous.plan.prefs.loop === '30' ? 30 : 1),
    nextPass = duration(next) / (next.plan.prefs.loop === '30' ? 30 : 1);
  if (!(previousPass > 0 && nextPass > 0)) return 0;
  const round = Math.floor(position / previousPass), offset = position % previousPass;
  let mapped = Math.min(offset, Math.max(0, nextPass - .001));
  const oldLines = previous.timeline, newLines = next.timeline;
  if (oldLines?.length && oldLines.length === newLines?.length) {
    const index = oldLines.findIndex(line => offset <= line.end);
    if (index >= 0) {
      if (offset >= oldLines[index].start) mapped = newLines[index].start + offset - oldLines[index].start;
      else {
        const oldGapStart = index ? oldLines[index-1].end : 0, newGapStart = index ? newLines[index-1].end : 0;
        mapped = newGapStart + Math.min(offset-oldGapStart, newLines[index].start-newGapStart);
      }
    } else mapped = newLines.at(-1).end + Math.min(offset-oldLines.at(-1).end, Math.max(0,nextPass-newLines.at(-1).end));
  }
  return Math.min(Math.max(0, duration(next) - .001), round * nextPass + mapped);
}
async function memoryChangePlaybackSettings(changes) {
  const audio = document.getElementById('memAudio'), pending = memoryState.echoRestore;
  const restore = Object.assign({}, pending || { previous: memoryState.prepared, position: audio.currentTime || 0, playing: !audio.paused, noteId: memoryState.note?.id });
  memoryStop(false);
  memoryPrefs = memoryPrefsNormalize(Object.assign({}, memoryPrefs, changes));
  memorySavePrefs();memoryRenderControls();memoryInvalidateAudio();
  memoryState.echoRestore = restore;
  const ready = await memoryPrepareAudio();
  if (memoryState.echoRestore !== restore) return;
  if (!ready) { memoryState.echoRestore = null;return; }
  const next = memoryState.prepared, serial = memoryState.prepareSerial;
  if (!restore.previous || next.noteId !== restore.noteId || (!restore.playing && !restore.position)) { memoryState.echoRestore = null;return; }
  const apply = () => {
    if (memoryState.echoRestore !== restore || serial !== memoryState.prepareSerial || memoryState.note?.id !== restore.noteId) return;
    memoryState.echoRestore = null;
    try { audio.currentTime = memoryEchoPosition(restore.previous, next, restore.position); } catch (e) {}
  };
  if (audio.readyState >= 1) apply();
  else audio.addEventListener('loadedmetadata', apply, { once: true });
  // Safari may wait for play() before loading metadata; seek as soon as it arrives.
  if (restore.playing) memoryResume();
}
function memoryChangeEcho(changes) {
  if (memoryPrefs.engine === 'device') { memorySetStatus('エコーは保存音声で使えます。読み上げ方法を「OpenAIの保存音声」にしてください。');return; }
  return memoryChangePlaybackSettings(changes);
}
function memoryToggleEcho() { return memoryChangeEcho({ echo: !memoryPrefs.echo }); }
function memoryEchoAmountChanged(value) { return memoryChangeEcho({ echoAmount: value }); }
function memoryChangeReverb(changes) {
  if (memoryPrefs.engine === 'device') { memorySetStatus('リバーブは保存音声で使えます。読み上げ方法を「OpenAIの保存音声」にしてください。');return; }
  return memoryChangePlaybackSettings(changes);
}
function memoryToggleReverb() { return memoryChangeReverb({ reverb: !memoryPrefs.reverb }); }
function memoryReverbAmountChanged(value) { return memoryChangeReverb({ reverbAmount: value }); }
function memoryEffectStatus(prefs) {
  return [['echo','エコー'],['reverb','リバーブ']].filter(([key]) => prefs[key]).map(([key,name]) => `${name}ON（強さ${Math.round(prefs[key + 'Amount'] * 100)}%）。`).join('');
}
function memorySettingsChanged() {
  clearTimeout(memoryState.toneTimer);
  memoryStop(false);
  const previousVoice = document.getElementById('memVoice').value;
  memoryPrefs = memoryPrefsNormalize(
    Object.assign({}, memoryPrefs, {
      engine: document.getElementById('memEngine').value,
      fixed: document.getElementById('memSpeedMode').value === 'fixed',
      fixedRate: document.getElementById('memFixedRate').value,
      gap: document.getElementById('memGap').value,
      voice: previousVoice,
      model: document.getElementById('memModel').value,
      tone: document.getElementById('memTone').value,
      ttsVoiceURI: document.getElementById('memTtsVoice').value
    })
  );
  memorySavePrefs();
  memoryRenderVoiceOptions();
  if (previousVoice !== memoryPrefs.voice) {
    document.getElementById('memModelInfo').textContent +=
      ' このモデルで使える' + MEMORY_VOICE_LABELS[memoryPrefs.voice] + 'に変更しました。';
  }
  memoryRenderControls();
  memoryInvalidateAudio();
  memoryPrepareAudio();
}
function memoryToneChanged() {
  const tone = memoryNormalizeTone(document.getElementById('memTone').value);
  if (tone === memoryPrefs.tone) return;
  memoryStop(false);
  memoryPrefs.tone = tone;
  memorySavePrefs();
  memoryInvalidateAudio();
  clearTimeout(memoryState.toneTimer);
  memoryState.toneTimer = setTimeout(() => memoryPrepareAudio(), 350);
}
function memorySaveKey(value) {
  try {
    setOpenAIKey(value);
    toast('AI文章生成・暗記音声の共通キーを更新しました');
  } catch (error) {
    memorySetStatus(memoryError(error));
  }
}
function memoryCycleSpeed() {
  if (memoryPrefs.fixed) {
    memoryShowAudioSettings();
    toast('🔒 固定速度は設定から変更できます');
    return;
  }
  memoryStop(false);
  const speeds = [0.5, 0.6, 0.7, 0.8, 0.9, 1, 1.1, 1.2],
    next = speeds.find((s) => s > memoryPrefs.speed + 0.01);
  memoryPrefs.speed = next || 0.5;
  memorySavePrefs();
  memoryRenderControls();
  memoryInvalidateAudio();
  memoryPrepareAudio();
}
function memoryCycleLoop() {
  memoryStop(false);
  memoryPrefs.loop = { off: 'infinite', infinite: '30', 30: 'off' }[memoryPrefs.loop];
  memorySavePrefs();
  memoryRenderControls();
  memoryInvalidateAudio();
  memoryPrepareAudio();
}
function memoryInvalidateAudio() {
  memoryState.echoRestore = null;
  memoryState.prepareSerial++;
  if (memoryState.prepared) {
    URL.revokeObjectURL(memoryState.prepared.url);
    memoryState.prepared = null;
  }
  const a = document.getElementById('memAudio');
  a.pause();
  a.removeAttribute('src');
  a.hidden = true;
  document.getElementById('memDownloadAudio').disabled = true;
}
function memoryAudioPlan(html, prefs = memoryPrefs) {
  const root = document.createElement('div');
  root.innerHTML = memorySanitize(html);
  const lines = [...root.children].map((b) => b.textContent.trim());
  const segments = lines.flatMap((text, line) => text ? [{ text, line }] : []);
  return { segments, lines, prefs: Object.assign({}, prefs), text: lines.join('\n').trim() };
}
function memoryAudioChunks(text) {
  // Long lines use the original chunk boundaries so previously generated audio stays reusable.
  const chars = Array.from(text), chunks = [];
  while (chars.length) {
    let length = Math.min(400, chars.length);
    if (length < chars.length) {
      const head = chars.slice(0, length).join(''),
        at = Math.max(head.lastIndexOf('。'), head.lastIndexOf('！'), head.lastIndexOf('？'), head.lastIndexOf('. '));
      if (at > 100) length = Array.from(head.slice(0, at + 1)).length;
    }
    chunks.push(chars.splice(0, length).join(''));
  }
  return chunks;
}
async function memoryClipId(segment, prefs) {
  // Empty/unsupported tone keeps the original key so existing saved audio remains reusable.
  const identity = ['memory-pcm-v1', prefs.model, prefs.voice, segment.text];
  const tone = memoryEffectiveTone(prefs);
  if (tone) identity.push(tone);
  const bytes = new TextEncoder().encode(JSON.stringify(identity)),
    digest = await crypto.subtle.digest('SHA-256', bytes);
  return [...new Uint8Array(digest)].map((x) => x.toString(16).padStart(2, '0')).join('');
}
async function memoryResolveLineClip(segment, prefs, key = '', signal) {
  const id = await memoryClipId(segment, prefs), saved = await memoryStore('clips', 'get', id);
  if (saved) return { clip: saved, reused: true };
  const parts = [];
  let created = false;
  for (const text of memoryAudioChunks(segment.text)) {
    if (signal?.aborted) throw new DOMException('中止', 'AbortError');
    const partId = await memoryClipId({ text }, prefs);
    let clip = await memoryStore('clips', 'get', partId);
    if (signal?.aborted) throw new DOMException('中止', 'AbortError');
    if (!clip) {
      // Playback only reads cached audio; generation is authorized by the generate button.
      if (!key) return null;
      const pcm = await memoryGenerateClip(text, prefs, key, signal);
      clip = { id: partId, pcm, createdAt: Date.now() };
      await memoryStore('clips', 'put', clip);
      created = true;
    }
    parts.push(clip.pcm);
  }
  const clip = { id, pcm: new Blob(parts, { type: 'application/octet-stream' }), createdAt: Date.now() };
  if (parts.length > 1) await memoryStore('clips', 'put', clip);
  return { clip, reused: !created };
}
function memoryWave(parts, repeat = 1) {
  const bytes = parts.reduce((n, p) => n + p.size, 0) * repeat;
  if (bytes > 0xffffffff - 36) throw Error('音声が長すぎます。ノートを分けるか、ループをOFFにしてください');
  const header = new ArrayBuffer(44),
    view = new DataView(header);
  const str = (at, s) => {
    for (let i = 0; i < s.length; i++) view.setUint8(at + i, s.charCodeAt(i));
  };
  str(0, 'RIFF');
  view.setUint32(4, 36 + bytes, true);
  str(8, 'WAVEfmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, 24000, true);
  view.setUint32(28, 48000, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  str(36, 'data');
  view.setUint32(40, bytes, true);
  const all = [header];
  for (let i = 0; i < repeat; i++) all.push(...parts);
  return new Blob(all, { type: 'audio/wav' });
}
function memoryWaveParts(plan, clips) {
  const rate = plan.prefs.fixed ? plan.prefs.fixedRate : plan.prefs.speed,
    parts = [];
  for (let i = 0; i < clips.length; i++) {
    if (i && plan.prefs.gap > 0 && plan.segments[i].line > plan.segments[i - 1].line) {
      const frames = Math.round(24000 * plan.prefs.gap * rate * (plan.segments[i].line - plan.segments[i - 1].line));
      parts.push(new Blob([new Uint8Array(frames * 2)]));
    }
    parts.push(clips[i].pcm);
  }
  if (plan.prefs.loop !== 'off' && plan.prefs.gap > 0)
    parts.push(new Blob([new Uint8Array(Math.round(24000 * plan.prefs.gap * rate) * 2)]));
  return parts;
}
function memoryBuildWave(plan, clips) {
  return memoryWave(memoryWaveParts(plan, clips), plan.prefs.loop === '30' ? 30 : 1);
}
async function memoryEchoWave(plan, clips, isCurrent = () => true) {
  if (!plan.prefs.echo) return memoryBuildWave(plan, clips);
  // Bake a short, fading echo into playback PCM so the existing native <audio>
  // player can keep working with the screen off. Original cached clips stay dry.
  const source = new Blob(memoryWaveParts(plan, clips)), frames = source.size / 2;
  if (!Number.isInteger(frames)) throw Error('保存音声を読み取れません。');
  if (!frames) return memoryBuildWave(plan, clips);
  const prefs = memoryPrefsNormalize(plan.prefs), rate = prefs.fixed ? prefs.fixedRate : prefs.speed,
    delay = Math.max(1, Math.round(24000 * .22 * rate)), weights = [1, prefs.echoAmount, prefs.echoAmount ** 2, prefs.echoAmount ** 3],
    gain = 1 / weights.reduce((a, b) => a + b, 0),
    endGap = prefs.loop !== 'off' ? Math.round(24000 * prefs.gap * rate) : 0,
    outputFrames = frames + Math.max(0, delay * 3 - endGap), repeat = prefs.loop === '30' ? 30 : 1, parts = [];
  if (outputFrames * 2 * repeat > 0xffffffff - 36) throw Error('音声が長すぎます。ノートを分けるか、ループをOFFにしてください');
  for (let start = 0; start < outputFrames; start += 65536) {
    if (!isCurrent()) throw new DOMException('中止', 'AbortError');
    const count = Math.min(65536, outputFrames - start), from = Math.max(0, start - delay * 3), to = Math.min(frames, start + count),
      input = new DataView(await source.slice(from * 2, to * 2).arrayBuffer()), bytes = new Uint8Array(count * 2), output = new DataView(bytes.buffer);
    if (!isCurrent()) throw new DOMException('中止', 'AbortError');
    for (let i = 0; i < count; i++) {
      let sample = 0;
      for (let tap = 0; tap < weights.length; tap++) {
        const frame = start + i - delay * tap;
        if (frame >= from && frame < to) sample += input.getInt16((frame - from) * 2, true) * weights[tap];
      }
      output.setInt16(i * 2, Math.max(-32768, Math.min(32767, Math.round(sample * gain))), true);
    }
    parts.push(new Blob([bytes]));
  }
  if (!isCurrent()) throw new DOMException('中止', 'AbortError');
  return memoryWave(parts, repeat);
}
async function memoryPlaybackWave(plan, clips, isCurrent = () => true) {
  if (!plan.prefs.reverb) return memoryEchoWave(plan, clips, isCurrent);
  // Process one pass, then repeat the finished WAV. Cached PCM and Drive exports stay dry.
  const prefs = memoryPrefsNormalize(plan.prefs), rate = prefs.fixed ? prefs.fixedRate : prefs.speed;
  const onePass = { ...plan, prefs: { ...prefs, loop: prefs.loop === 'off' ? 'off' : 'infinite' } };
  const dry = await memoryEchoWave(onePass, clips, isCurrent), source = dry.slice(44), frames = source.size / 2;
  if (!isCurrent()) throw new DOMException('中止', 'AbortError');
  if (!Number.isInteger(frames)) throw Error('保存音声を読み取れません。');
  if (!frames) return dry;
  // Parallel damped combs and two all-pass diffusers create a dense, warm room decay.
  // Scale delays with playback speed to keep the perceived room size consistent.
  const makeDelay = seconds => ({ data: new Float32Array(Math.max(1, Math.round(24000 * seconds * rate))), at: 0, low: 0 });
  const combs = [.0297,.0331,.0371,.0411,.0437,.0479,.0533,.0593].map(seconds => ({ ...makeDelay(seconds), feedback: 10 ** (-3 * seconds / .85) }));
  const diffusers = [.005,.0017].map(makeDelay), damping = Math.exp(-2 * Math.PI * 3200 / (24000 * rate));
  const remainingGap = prefs.loop === 'off' ? 0 : Math.max(0, Math.round(24000 * prefs.gap * rate) - (prefs.echo ? Math.round(24000 * .22 * rate) * 3 : 0));
  const tail = Math.round(24000 * 1.8 * rate), outputFrames = frames + Math.max(0, tail - remainingGap);
  const repeat = prefs.loop === '30' ? 30 : 1, parts = [], wet = prefs.reverbAmount;
  if (outputFrames * 2 * repeat > 0xffffffff - 36) throw Error('音声が長すぎます。ノートを分けるか、ループをOFFにしてください');
  for (let start = 0; start < outputFrames; start += 32768) {
    if (!isCurrent()) throw new DOMException('中止', 'AbortError');
    const count = Math.min(32768, outputFrames - start), input = new DataView(await source.slice(start * 2, Math.min(frames, start + count) * 2).arrayBuffer());
    if (!isCurrent()) throw new DOMException('中止', 'AbortError');
    const bytes = new Uint8Array(count * 2), output = new DataView(bytes.buffer);
    for (let i = 0; i < count; i++) {
      const original = i * 2 < input.byteLength ? input.getInt16(i * 2, true) / 32768 : 0;
      let room = 0;
      for (const comb of combs) {
        const delayed = comb.data[comb.at];
        comb.low = delayed * (1 - damping) + comb.low * damping;
        comb.data[comb.at] = original * (1 - comb.feedback) + comb.low * comb.feedback;
        comb.at = (comb.at + 1) % comb.data.length;
        room += delayed / combs.length;
      }
      for (const diffuser of diffusers) {
        const delayed = diffuser.data[diffuser.at], diffused = delayed - .5 * room;
        diffuser.data[diffuser.at] = room + .5 * diffused;
        diffuser.at = (diffuser.at + 1) % diffuser.data.length;
        room = diffused;
      }
      const sample = (original * (1 - wet) + room * wet) * 32768;
      output.setInt16(i * 2, Math.max(-32768, Math.min(32767, Math.round(sample))), true);
    }
    parts.push(new Blob([bytes]));
    // Give Stop and preference changes a chance to cancel long renders on iPhone.
    await new Promise(resolve => setTimeout(resolve, 0));
  }
  if (!isCurrent()) throw new DOMException('中止', 'AbortError');
  return memoryWave(parts, repeat);
}
async function memoryPrepareAudio() {
  if (!memoryState.note || memoryState.generation) return false;
  const plan = memoryAudioPlan(memoryEditorHTML());
  const previous = memoryState.prepared;
  if (
    previous &&
    previous.noteId === memoryState.note.id &&
    previous.plan.text === plan.text &&
    memoryAudioPrefsKey(previous.plan.prefs) === memoryAudioPrefsKey(plan.prefs)
  )
    return true;
  const serial = ++memoryState.prepareSerial,
    clips = [];
  if (!plan.text) {
    memorySetStatus('テキストを入力してください。画像は読み上げません。');
    return false;
  }
  try {
    for (const segment of plan.segments) {
      const resolved = await memoryResolveLineClip(segment, plan.prefs);
      if (serial !== memoryState.prepareSerial) return false;
      if (!resolved) {
        memorySetStatus('未生成の本文があります。▶ は端末TTS、⚙ の音声生成で保存できます。');
        return false;
      }
      clips.push(resolved.clip);
    }
    if (plan.prefs.echo || plan.prefs.reverb) memorySetStatus('保存音声にエフェクトをかけています…（端末内で処理・API消費なし）');
    const blob = await memoryPlaybackWave(plan, clips, () => serial === memoryState.prepareSerial);
    if (serial !== memoryState.prepareSerial) return false;
    if (memoryState.prepared) URL.revokeObjectURL(memoryState.prepared.url);
    const url = URL.createObjectURL(blob);
    memoryState.prepared = { url, blob, plan, timeline: memoryWaveTimeline(plan, clips), noteId: memoryState.note.id };
    const audio = document.getElementById('memAudio');
    audio.src = url;
    audio.hidden = false;
    audio.loop = plan.prefs.loop === 'infinite';
    audio.playbackRate = memoryRate();
    audio.defaultPlaybackRate = memoryRate();
    document.getElementById('memDownloadAudio').disabled = false;
    memorySetStatus('保存音声を準備しました。' + memoryEffectStatus(plan.prefs) + '▶ で再生してから画面をオフにできます。追加のAPI消費はありません。');
    return true;
  } catch (error) {
    if (serial === memoryState.prepareSerial) memorySetStatus(memoryError(error));
    return false;
  }
}
function memoryAudioPrefsKey(prefs) {
  const copy=Object.assign({},prefs);delete copy.bgmEnabled;delete copy.bgmTrack;delete copy.bgmVolume;
  return JSON.stringify(copy);
}
async function memoryApiJSON(url, body, key, signal) {
  const res = await fetch(url, {
    method: 'POST',
    headers: { Authorization: 'Bearer ' + key, 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    signal
  });
  if (!res.ok) {
    let data = {};
    try {
      data = await res.json();
    } catch (e) {}
    throw Error(
      res.status === 401
        ? 'OpenAI APIキーを確認してください'
        : res.status === 429
          ? 'OpenAIの利用上限または混雑です。利用枠を確認してから再実行してください'
          : String((data.error && data.error.message) || 'OpenAI APIエラー ' + res.status)
    );
  }
  return res;
}
async function memoryGenerateClip(text, prefs, key, signal) {
  const model = memoryModelById(prefs.model);
  if (!model || !memoryVoicesForModel(prefs.model).includes(prefs.voice)) {
    throw Error('選択したモデルと声の組み合わせを設定で確認してください');
  }
  if (model.api === 'speech') {
    const body = { model: prefs.model, voice: prefs.voice, input: text, response_format: 'pcm' };
    if (model.instructions) body.instructions = memoryVoiceInstructions(prefs);
    const response = await memoryApiJSON('https://api.openai.com/v1/audio/speech', body, key, signal);
    const pcm = await response.blob();
    apiUsageTrackAudio(prefs.model,text,body.instructions||'',pcm.size/48000);
    if (!pcm.size || pcm.size % 2) throw Error('音声データを読み取れませんでした');
    return pcm;
  }
  const auth = await memoryApiJSON(
      'https://api.openai.com/v1/realtime/client_secrets',
      { session: { type: 'realtime', model: prefs.model } },
      key,
      signal
    ),
    token = await auth.json();
  if (!token.value) throw Error('音声接続用の一時キーを取得できませんでした');
  if (signal.aborted) throw new DOMException('中止', 'AbortError');
  return new Promise((resolve, reject) => {
    const ws = new WebSocket('wss://api.openai.com/v1/realtime?model=' + encodeURIComponent(prefs.model), [
      'realtime',
      'openai-insecure-api-key.' + token.value
    ]);
    let done = false,
      parts = [],
      size = 0, accepted = false, responseUsage = null;
    const timer = setTimeout(
      () => finish(Error('音声生成がタイムアウトしました。保存済みの部分は再利用できます。')),
      120000
    );
    function finish(error) {
      if (done) return;
      done = true;
      if(accepted||size||responseUsage)apiUsageTrackAudio(prefs.model,text,memoryVoiceInstructions(prefs,true),size/48000,responseUsage);
      clearTimeout(timer);
      signal.removeEventListener('abort', abort);
      ws.close();
      if (error) reject(error);
      else if (!size || size % 2) reject(Error('音声が生成されませんでした'));
      else resolve(new Blob(parts, { type: 'application/octet-stream' }));
    }
    function abort() {
      finish(new DOMException('中止', 'AbortError'));
    }
    signal.addEventListener('abort', abort, { once: true });
    ws.onerror = () => finish(Error('OpenAI音声への接続に失敗しました。通信・モデル利用権限を確認してください'));
    ws.onclose = () => {
      if (!done) finish(Error('音声生成が途中で切断されました'));
    };
    ws.onmessage = (event) => {
      try {
        const e = JSON.parse(event.data);
        if (e.type === 'session.created')
          ws.send(
            JSON.stringify({
              type: 'session.update',
              session: {
                type: 'realtime',
                output_modalities: ['audio'],
                audio: {
                  input: { turn_detection: null },
                  output: { format: { type: 'audio/pcm', rate: 24000 }, voice: prefs.voice }
                },
                instructions: memoryVoiceInstructions(prefs, true)
              }
            })
          );
        else if (e.type === 'session.updated') {
          ws.send(
            JSON.stringify({
              type: 'conversation.item.create',
              item: { type: 'message', role: 'user', content: [{ type: 'input_text', text }] }
            })
          );
          ws.send(
            JSON.stringify({
              type: 'response.create',
              response: { output_modalities: ['audio'], max_output_tokens: 4096 }
            })
          );
        } else if (e.type === 'response.created') accepted = true;
        else if (e.type === 'response.output_audio.delta') {
          const binary = atob(e.delta),
            bytes = new Uint8Array(binary.length);
          for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
          size += bytes.length;
          if (size > 48 * 1024 * 1024) throw Error('1区間の音声が長すぎます');
          parts.push(bytes);
        } else if (e.type === 'error') finish(Error((e.error && e.error.message) || 'OpenAI音声生成エラー'));
        else if (e.type === 'response.done') {
          accepted = !!e.response;
          responseUsage = e.response?.usage;
          if (e.response && e.response.status === 'completed') finish();
          else finish(Error('音声を最後まで生成できませんでした。本文を短く分けてください'));
        }
      } catch (error) {
        finish(error);
      }
    };
  });
}
async function memoryGenerate() {
  if (memoryState.generation || memoryState.startingGeneration || memoryState.driveUpload) return;
  memoryState.startingGeneration = true;
  let saved;
  try { saved = await memorySave(); }
  finally { memoryState.startingGeneration = false; }
  if (!saved) return;
  const key = getOpenAIKey();
  if (!key) {
    document.getElementById('memApiKey').focus();
    memorySetStatus('OpenAI APIキーを設定してください。未設定でも端末TTSは使えます。');
    return;
  }
  const plan = memoryAudioPlan(memoryEditorHTML());
  plan.title = memoryState.note.title;
  if (!plan.text) {
    memorySetStatus('読み上げるテキストを入力してください');
    return;
  }
  memoryStop();
  const controller = new AbortController(),
    noteId = memoryState.note.id,
    button = document.getElementById('memGenerate');
  memoryState.generation = controller;
  button.disabled = true;
  button.setAttribute('aria-busy', 'true');
  let created = 0,
    reused = 0,
    failure = '', generated = false;
  try {
    for (let i = 0; i < plan.segments.length; i++) {
      if (controller.signal.aborted) throw new DOMException('中止', 'AbortError');
      memorySetStatus(
        `行ごとに音声を生成・保存中 ${i + 1}/${plan.segments.length}行（再利用 ${reused}行）画面を開いたままお待ちください。`
      );
      const timeout = setTimeout(() => controller.abort(), 150000);
      let resolved;
      try {
        resolved = await memoryResolveLineClip(plan.segments[i], plan.prefs, key, controller.signal);
      } finally {
        clearTimeout(timeout);
      }
      if (resolved.reused) reused++;
      else created++;
    }
    try {
      if (navigator.storage && navigator.storage.persist) await navigator.storage.persist();
    } catch (e) {}
    memorySetStatus(`音声を行ごとに保存しました（新規 ${created}行・再利用 ${reused}行）。`);
    generated = true;
  } catch (error) {
    failure = memoryError(error);
    memorySetStatus(failure);
  } finally {
    memoryState.generation = null;
    button.disabled = false;
    button.setAttribute('aria-busy', 'false');
    if (memoryState.note && memoryState.note.id === noteId) {
      const complete = await memoryPrepareAudio();
      if (complete) toast('🔊 保存音声の準備ができました');
      else if (failure) memorySetStatus(failure);
    }
    if (generated) await memorySaveAudioToDrive(plan);
  }
}
function memoryCancelGeneration() {
  if (memoryState.generation) memoryState.generation.abort();
  if (memoryState.driveUpload) memoryState.driveUpload.abort();
}
/* Audio archives are one natural-speed WAV, without playback loops or added gaps. */
async function memoryDriveRequest(action, payload, signal) {
  const url = String(D.settings.syncUrl || '').trim(), key = String(D.settings.syncKey || '').trim();
  if (!url || !key) throw Error('共有ドライブへの保存には、設定の端末間同期URL・合言葉が必要です。');
  const endpoint = rvtGasURL(url);
  const response = await fetch(endpoint, {method:'POST',headers:{'Content-Type':'text/plain'},body:JSON.stringify(Object.assign({},payload,{action,key})),signal});
  if (!response.ok) throw Error('共有ドライブへの通信に失敗しました。');
  const result = await response.json();
  if (result.memoryDriveVersion !== 1) throw Error('同期GASを暗記音声の保存に対応した版へ更新してください。');
  if (!result.ok) throw Error(result.message || '共有ドライブへの保存に失敗しました。');
  return result;
}
function memoryDriveStatus(text) {
  document.getElementById('memDriveStatus').textContent = text;
}
async function memorySaveAudioToDrive(plan) {
  if (memoryState.driveUpload || memoryState.generation || !memoryState.note) return;
  if (!plan || !Array.isArray(plan.segments)) plan = memoryAudioPlan(memoryEditorHTML());
  const title = plan.title || memoryState.note.title || '暗記音声', controller = new AbortController();
  memoryState.driveUpload = controller;
  const button = document.getElementById('memDriveSave'), generate = document.getElementById('memGenerate');
  button.disabled = true; generate.disabled = true; button.setAttribute('aria-busy','true');
  document.getElementById('memDriveLink').hidden = true;
  async function request(action, payload) {
    const timeout = setTimeout(() => controller.abort(), 60000);
    try { return await memoryDriveRequest(action,payload,controller.signal); }
    finally { clearTimeout(timeout); }
  }
  try {
    if (!plan.text) throw Error('読み上げるテキストを入力してください。');
    const clips = [], ids = [];
    for (const segment of plan.segments) {
      const id = await memoryClipId(segment,plan.prefs), clip = await memoryStore('clips','get',id);
      if (!clip) throw Error('まだ生成されていない音声があります。「音声生成・Drive保存」を押してください。');
      clips.push(clip); ids.push([id,clip.pcm.size]);
    }
    const archivePlan = Object.assign({},plan,{prefs:Object.assign({},plan.prefs,{loop:'off',gap:0,speed:1,fixed:false})});
    const blob = memoryBuildWave(archivePlan,clips);
    if (blob.size > 250*1024*1024) throw Error('音声が250MBを超えています。ノートを分けて保存してください。');
    const digest = await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(['rvt-drive-wav-v1',ids])));
    const audioId = [...new Uint8Array(digest)].map(x=>x.toString(16).padStart(2,'0')).join('');
    const metadata = {audioId,bytes:blob.size,name:`${title.slice(0,70)}_${plan.prefs.model}_${plan.prefs.voice}_${audioId.slice(0,8)}.wav`,model:plan.prefs.model,voice:plan.prefs.voice};
    memoryDriveStatus('☁️ 共有ドライブへの保存先を確認しています…');
    let progress = await request('rvtMemoryStart',metadata), failures = 0;
    while (!progress.done) {
      if (controller.signal.aborted) throw new DOMException('中止','AbortError');
      const offset = progress.offset;
      if (!Number.isInteger(offset) || offset < 0 || offset >= blob.size) throw Error('保存の進捗を確認できませんでした。再試行してください。');
      memoryDriveStatus(`☁️ 共有ドライブへ保存中 ${Math.floor(offset/blob.size*100)}%（端末にも保存済み）`);
      const bytes = new Uint8Array(await blob.slice(offset,offset+1048576).arrayBuffer());
      let binary = '';
      for (let i=0;i<bytes.length;i+=8192) binary += String.fromCharCode(...bytes.subarray(i,i+8192));
      try {
        const next = await request('rvtMemoryChunk',{audioId,offset,base64:btoa(binary)});
        if (!next.done && next.offset <= offset) throw Error('保存の進捗が更新されませんでした。');
        progress = next; failures = 0;
      } catch (error) {
        if (controller.signal.aborted || failures++ >= 2) throw error;
        progress = await request('rvtMemoryStart',metadata);
      }
    }
    if (!/^https:\/\/drive\.google\.com\/file\/d\/[\w-]+\//.test(progress.url || '') || progress.offset !== blob.size) throw Error('共有ドライブの保存結果を確認できませんでした。');
    const link = document.getElementById('memDriveLink');
    link.href = progress.url; link.hidden = false;
    memoryDriveStatus('✅ 共有ドライブにWAVを保存しました。同じ本文・モデル・声・トーンの保存音声は再利用します。');
    return true;
  } catch (error) {
    let message = memoryError(error), key = String(D.settings.syncKey || '');
    if (key) message = message.split(key).join('[非表示]');
    memoryDriveStatus('☁️ Drive保存は未完了です。端末の音声は残っています。'+message+' 上の保存ボタンから再試行できます。');
    return false;
  } finally {
    memoryState.driveUpload = null;
    button.disabled = false; generate.disabled = false; button.setAttribute('aria-busy','false');
  }
}
function memoryUsePlaybackSession() {
  try {
    if (navigator.audioSession) navigator.audioSession.type = 'playback';
  } catch (e) {}
}
function memoryMediaSession() {
  if (!navigator.mediaSession) return;
  try {
    const a = document.getElementById('memAudio');
    if (window.MediaMetadata)
      navigator.mediaSession.metadata = new MediaMetadata({
        title: memoryState.prepared?.plan ? memoryState.note?.title || '暗記ノート' : '暗記ノート',
        artist: 'Routine · 暗記',
        album: '保存音声'
      });
    for (const [action, fn] of Object.entries({
      play: () => memoryResume(),
      pause: () => {
        a.pause();
      },
      stop: () => memoryStop(),
      seekbackward: () => {
        a.currentTime = Math.max(0, a.currentTime - 10);
      },
      seekforward: () => {
        a.currentTime = Math.min(a.duration || 0, a.currentTime + 10);
      },
      seekto: (e) => {
        if (Number.isFinite(e.seekTime)) a.currentTime = e.seekTime;
      }
    }))
      try {
        navigator.mediaSession.setActionHandler(action, fn);
      } catch (e) {}
    navigator.mediaSession.playbackState = a.paused ? 'paused' : 'playing';
  } catch (e) {}
}
function memoryMediaPosition() {
  try {
    const a = document.getElementById('memAudio');
    if (
      navigator.mediaSession &&
      navigator.mediaSession.setPositionState &&
      Number.isFinite(a.duration) &&
      a.duration > 0
    )
      navigator.mediaSession.setPositionState({
        duration: a.duration,
        position: Math.min(a.currentTime, a.duration),
        playbackRate: a.playbackRate
      });
  } catch (e) {}
}
function memoryResume() {
  const a = document.getElementById('memAudio');
  const source = a.getAttribute('src');
  if (!source) return;
  memoryUsePlaybackSession();
  a.playbackRate = memoryRate();
  a.play()
    .then(() => {
      if (a.paused || a.getAttribute('src') !== source) return;
      memoryState.playing = true;
      memoryMediaSession();
    })
    .catch(error => {
      if (error.name !== 'AbortError' && a.paused && a.getAttribute('src') === source)
        memorySetStatus('Safariで▶をもう一度タップしてください。');
    });
}
function memoryPlay(forceTTS = false) {
  if (!memoryState.note) return;
  forceTTS = forceTTS || memoryPrefs.engine === 'device';
  if (!forceTTS && memoryState.prepared) {
    if (memoryState.ttsActive) memoryStop(false);
    if (memoryPrefs.bgmEnabled) memoryStartBgm();
    memoryResume();return;
  }
  // Speech must begin in the tap handler. Awaiting IndexedDB before the TTS
  // fallback loses iPhone's user activation and can silently leave it queued.
  memoryPlayTTS();
}
function memoryTtsSegments(plan, rate) {
  const segments = [], limit = Math.max(25, Math.min(120, Math.round(60 * rate)));
  for (const line of plan.segments) {
    const chars = Array.from(line.text);
    while (chars.length) {
      let count = Math.min(limit, chars.length);
      if (count < chars.length) {
        const head = chars.slice(0, count).join('');
        const split = Math.max(...['。','！','？','、','. ',' '].map(mark => head.lastIndexOf(mark)));
        if (split >= limit * .4) count = Array.from(head.slice(0, split + 1)).length;
      }
      const text = chars.splice(0, count).join('');
      if (text.trim()) segments.push({text, line:line.line});
    }
  }
  return segments;
}
function memoryQueuePrepare() {
  clearTimeout(memoryState.prepareTimer);
  memoryState.prepareTimer = setTimeout(() => {
    if (!memoryState.playing && !memoryState.generation && !memoryState.startingGeneration) memoryPrepareAudio();
  }, 200);
}
function memoryPlayTTS() {
  if (!('speechSynthesis' in window) || !('SpeechSynthesisUtterance' in window)) {
    memorySetStatus('端末TTS非対応です。保存音声をご利用ください。', true);return;
  }
  const plan = memoryAudioPlan(memoryEditorHTML()), segments = memoryTtsSegments(plan, memoryRate());
  if (!segments.length) { memorySetStatus('テキストを入力してください。', true);return; }
  const hadTTS = !!memoryState.ttsUtterance, synth = window.speechSynthesis;
  memoryStop(false);
  const token = ++memoryState.ttsToken;
  memoryState.prepareSerial++;memoryState.ttsActive = true;memoryState.playing = true;
  if (!hadTTS && (synth.speaking || synth.pending)) synth.cancel();
  if (synth.paused) synth.resume();
  useMixedAudioSession();
  if (memoryPrefs.bgmEnabled) memoryStartBgm();
  const count = memoryPrefs.loop === 'infinite' ? Infinity : memoryPrefs.loop === '30' ? 30 : 1;
  let round = 0, index = 0;
  function finish(message) {
    clearTimeout(memoryState.ttsWatchdog);clearTimeout(memoryState.ttsTimer);
    memoryState.ttsUtterance = null;memoryState.ttsSpeaking = false;memoryState.ttsActive = false;memoryState.playing = false;
    memoryBgmDuck(false);memorySetStatus(message, true);
  }
  function next() {
    if (token !== memoryState.ttsToken) return;
    if (index >= segments.length) {
      index = 0;round++;
      if (round >= count) {
        finish('端末TTSの再生が終わりました');memoryQueuePrepare();return;
      }
    }
    playPart(segments[index++], 0);
  }
  function playPart(current, attempt) {
    if (token !== memoryState.ttsToken) return;
    const u = new SpeechSynthesisUtterance(current.text);
    let started = false, settled = false;
    const active = () => token === memoryState.ttsToken && memoryState.ttsUtterance === u && !settled;
    const fail = message => {
      if (!active()) return;
      settled = true;finish(message);
      if (synth.speaking || synth.pending) synth.cancel();
    };
    const retry = () => {
      if (!active()) return;
      settled = true;clearTimeout(memoryState.ttsWatchdog);
      memoryState.ttsUtterance = null;memoryState.ttsSpeaking = false;memoryBgmDuck(false);
      if (synth.speaking || synth.pending) synth.cancel();
      if (synth.paused) synth.resume();
      memoryState.ttsTimer = setTimeout(() => playPart(current, 1), 120);
    };
    const complete = () => {
      if (!active()) return;
      settled = true;clearTimeout(memoryState.ttsWatchdog);
      memoryState.ttsUtterance = null;memoryState.ttsSpeaking = false;memoryBgmDuck(false);
      const following = segments[index], gap = following ? Math.max(0, following.line - current.line) * memoryPrefs.gap : memoryPrefs.gap;
      memoryState.ttsTimer = setTimeout(next, gap * 1000);
    };
    u.lang = 'ja-JP';u.rate = memoryRate();u.volume = 1;
    const voices = memoryTtsVoices(), voice = (!attempt && voices.find(v => v.voiceURI === memoryPrefs.ttsVoiceURI)) || voices.find(v => v.lang.startsWith('ja') && v.localService) || voices.find(v => v.lang.startsWith('ja'));
    if (voice) { u.voice = voice;u.lang = voice.lang; }
    u.onstart = () => {
      if (!active()) return;
      started = true;memoryState.ttsSpeaking = true;memoryBgmDuck(true);
      clearTimeout(memoryState.ttsWatchdog);
      memorySetStatus('端末TTSで再生中。' + (memoryPrefs.echo || memoryPrefs.reverb ? 'エコー・リバーブは保存音声にのみかかります。' : '') + '画面を表示したままご利用ください。');
      memoryState.ttsWatchdog = setTimeout(() => {
        if (!active()) return;
        if (!synth.speaking && !synth.pending) complete();
        else fail('端末TTSが停止しました。再生ボタンをもう一度押してください。');
      }, Math.max(20000, Array.from(current.text).length / u.rate * 1200 + 5000));
    };
    u.onend = complete;
    u.onerror = event => {
      if (!active()) return;
      if (!started && !attempt && event.error !== 'not-allowed') retry();
      else fail(event.error === 'not-allowed' ? '端末TTSを開始できません。再生ボタンをもう一度タップしてください。' : '端末TTSが中断されました。再生ボタンをもう一度押してください。');
    };
    // Keep a strong reference until the engine finishes; Safari can otherwise lose callbacks.
    memoryState.ttsUtterance = u;
    memoryState.ttsWatchdog = setTimeout(() => {
      if (!active() || started) return;
      if (synth.paused) synth.resume();
      memoryState.ttsWatchdog = setTimeout(() => {
        if (!active() || started) return;
        if (synth.speaking && !synth.paused) u.onstart();
        else if (!attempt) retry();
        else fail('端末TTSを開始できませんでした。再生ボタンをもう一度タップしてください。');
      }, 1000);
    }, 3000);
    try { if (synth.paused) synth.resume();synth.speak(u);if (synth.paused) synth.resume(); }
    catch (error) { if (!attempt) retry();else fail('端末TTSを開始できませんでした。再生ボタンをもう一度押してください。'); }
  }
  memorySetStatus('端末TTSを開始しています…', true);
  next();
}
function memoryStop(stopBgm = true) {
  memoryState.echoRestore = null;
  const wasPlaying = memoryState.playing;
  memoryState.playing = false;
  memoryState.ttsToken++;
  clearTimeout(memoryState.ttsTimer);clearTimeout(memoryState.ttsWatchdog);
  memoryState.ttsUtterance = null;memoryState.ttsSpeaking = false;memoryState.ttsActive = false;
  memoryBgmDuck(false);if (stopBgm) memoryStopBgm();
  const a = document.getElementById('memAudio');
  if (a) {
    a.pause();
    try {
      a.currentTime = 0;
    } catch (e) {}
  }
  if ('speechSynthesis' in window && wasPlaying && (speechSynthesis.speaking || speechSynthesis.pending)) speechSynthesis.cancel();
  if (navigator.mediaSession && wasPlaying) {
    try {
      navigator.mediaSession.playbackState = 'none';
    } catch (e) {}
  }
}
function memoryDownloadAudio() {
  const p = memoryState.prepared;
  if (!p) {
    memorySetStatus('先に音声を生成してください');
    return;
  }
  memoryDownload(p.blob, (memoryState.note?.title || '暗記音声').replace(/[\\/:*?"<>|]/g, '_') + '.wav');
  toast('速度は再生アプリで設定してください。行間は現在の再生速度用です。');
}
function memoryBindEditorEvents(editor) {
  editor.addEventListener('pointerdown', () => {
    memoryState.selection = null;
  });
  editor.addEventListener('keydown', (e) => {
    if (e.key.startsWith('Arrow')) memoryState.selection = null;
  });
  editor.addEventListener('input', () => {
    memoryState.selection = null;
    memoryRefreshEditor();
    memoryChanged();
  });
  editor.addEventListener('click', (e) => {
    const mark = e.target.closest('.mem-mark');
    if (memoryState.readMode && mark && !window.getSelection()?.toString()) {
      mark.dataset.checked = String(mark.dataset.checked !== 'true');
      memoryChanged();
    }
  });
  // Native Enter, Backspace, Delete, arrows and undo operate on one editing host.
  editor.addEventListener('paste', (e) => {
    e.preventDefault();
    memoryCaptureSelection();
    const text = e.clipboardData.getData('text/plain');
    memoryInsertHTML(memoryParseNotation(text));
  });
  editor.addEventListener('drop', (e) => e.preventDefault());
}
function memoryInitEvents() {
  if ('speechSynthesis' in window && speechSynthesis.addEventListener) {
    speechSynthesis.addEventListener('voiceschanged', memoryRenderTtsVoices);
  }
  document.addEventListener('selectionchange', memoryCaptureSelection);
  memoryBindEditorEvents(document.getElementById('memEditor'));
  document.getElementById('memStage').addEventListener('scroll', () => {
    if (memoryState.maskFrame) return;
    memoryState.maskFrame = requestAnimationFrame(() => {
      memoryState.maskFrame = 0;
      memoryUpdateReadMask();
    });
  }, { passive: true });
  const a = document.getElementById('memAudio');
  a.addEventListener('play', () => {
    memoryState.playing = true;
    memoryBgmDuck(true);
    memoryUsePlaybackSession();
    memoryMediaSession();
    memorySetStatus('保存音声を再生中。' + memoryEffectStatus(memoryState.prepared?.plan.prefs || {}) + '画面オフ中もこの音声を連続再生します。');
  });
  a.addEventListener('pause', () => {
    if (memoryState.ttsActive) return;
    memoryState.playing = false;memoryBgmDuck(false);
    if (navigator.mediaSession)
      try {
        navigator.mediaSession.playbackState = 'paused';
      } catch (e) {}
  });
  a.addEventListener('ended', () => {
    if (memoryState.ttsActive) return;
    memoryState.playing = false;memoryBgmDuck(false);
    memorySetStatus('保存音声の再生が終わりました');
    if (navigator.mediaSession)
      try {
        navigator.mediaSession.playbackState = 'none';
      } catch (e) {}
  });
  a.addEventListener('error', () => {
    if (a.getAttribute('src'))
      memorySetStatus('音声を再生できませんでした。音声を書き出して再生するか、Safariで開き直してください。');
  });
  for (const event of ['timeupdate', 'loadedmetadata', 'ratechange']) a.addEventListener(event, memoryMediaPosition);
  window.addEventListener('pagehide', () => {
    if (memoryState.note) memorySave();
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && memoryState.note) memorySave();
  });
  window.addEventListener('resize', memorySheetLayout);
  window.visualViewport?.addEventListener('resize', memorySheetLayout);
}
memoryInitEvents();
