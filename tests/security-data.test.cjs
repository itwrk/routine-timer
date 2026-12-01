const assert = require('node:assert/strict');
const vm = require('node:vm');
const { readAppSource } = require('./helpers/app-source.cjs');
const source = readAppSource();
const security = source.slice(source.indexOf('/* ============ SECURITY START ============ */'), source.indexOf('/* ============ SECURITY END ============ */'));
const gas = 'https://script.google.com/macros/s/synthetic-test/exec';
const ctx = { URL, normalizeData: raw => ({ ...raw, settings: { ...raw.settings } }) };
vm.createContext(ctx);
vm.runInContext(security, ctx);
assert.equal(ctx.rvtGasURL(gas), gas);
for (const url of [
  'http://script.google.com/macros/s/test/exec',
  'https://script.google.com.attacker.invalid/macros/s/test/exec',
  'https://attacker.invalid/exec',
  'https://user:password@script.google.com/macros/s/test/exec',
  'https://script.google.com:8443/macros/s/test/exec',
  gas + '?key=synthetic-secret', gas + '#fragment', gas + '?', gas + '#',
  'https://script.google.com/macros/s/test/dev',
  'https://script.google.com/other/s/test/exec',
  'javascript:void(0)', '/relative/path', ''
]) assert.throws(() => ctx.rvtGasURL(url), /GAS/);

const local = {
  routines: [{ id: 'synthetic-routine', steps: [] }],
  settings: {
    apiKey: 'synthetic-api-secret', syncUrl: gas, syncKey: 'synthetic-sync-secret', autoSync: true,
    notionBridgeUrl: gas, notionBridgeKey: 'synthetic-notion-secret', webhook: gas,
    youTubeAudio: true, rate: 1.2
  }
};
const original = JSON.stringify(local);
const exported = ctx.rvtPublicData(local);
assert.equal(JSON.stringify(local), original, 'export must not change the device settings');
assert.deepEqual(Object.keys(exported.settings), ['rate']);
assert.equal(exported.routines[0].id, 'synthetic-routine');
assert(!JSON.stringify(exported).includes('secret'));
const hostile = { routines: [{ id: 'imported-routine', steps: [] }], settings: { apiKey: 'foreign-api', syncKey: 'foreign-key', syncUrl: 'https://attacker.invalid', autoSync: true, webhook: 'https://attacker.invalid', rate: 0.8 } };
const restored = ctx.rvtPrepareRestore(hostile, local);
assert.equal(restored.settings.rate, 0.8);
for (const key of ['apiKey', 'syncUrl', 'syncKey', 'autoSync', 'notionBridgeUrl', 'notionBridgeKey', 'webhook', 'youTubeAudio']) {
  assert.equal(restored.settings[key], local.settings[key], key + ' must stay device-local');
}
assert.equal(ctx.rvtPrepareRestore(hostile, { settings: {} }).settings.syncUrl, undefined, 'imports must not introduce new connections');
const prototypePayload=JSON.parse('{"__proto__":{"webhook":"https://attacker.invalid","syncKey":"foreign-key"},"rate":1}');
const cleanedSettings=ctx.rvtKeepDeviceSettings(prototypePayload,{});
assert.equal(cleanedSettings.webhook,undefined,'imported prototypes must not introduce connection settings');
assert.equal(cleanedSettings.syncKey,undefined);
assert.equal(Object.hasOwn(cleanedSettings,'__proto__'),false);
for (const raw of [null, [], {}, { routines: 'invalid' }]) assert.throws(() => ctx.rvtPrepareRestore(raw, local), /バックアップ/);

function storage(initial, failWrites = false) {
  const values = new Map(initial ? [['rvt_v1', initial]] : []);
  return { values, getItem: key => values.get(key) ?? null, setItem(key, value) { if (failWrites) throw Error('quota'); values.set(key, value); } };
}
const damaged = storage('{ damaged synthetic data');
const recovered = ctx.rvtReadStoredData(damaged, 'rvt_v1', x => x, () => ({ routines: [] }));
assert(recovered.recoveryKey.startsWith('rvt_v1_recovery_'));
assert.equal(damaged.values.get(recovered.recoveryKey), damaged.values.get('rvt_v1'));
assert.equal(damaged.values.get('rvt_v1'), '{ damaged synthetic data', 'recovery must never overwrite its source');
const full = storage('{ broken', true);
assert.throws(() => ctx.rvtReadStoredData(full, 'rvt_v1', x => x, () => ({})), /quota/);
assert.equal(full.values.get('rvt_v1'), '{ broken');
const valid = ctx.rvtReadStoredData(storage(JSON.stringify(local)), 'rvt_v1', x => x, () => { throw Error('should not seed'); });
assert.equal(valid.recoveryKey, '');
assert.equal(valid.data.routines[0].id, 'synthetic-routine');
assert.equal(ctx.rvtReadStoredData(storage('null'), 'rvt_v1', x => x, () => ({ seeded: true })).data.seeded, true);
const cleanStored=ctx.rvtReadStoredData(storage('{"settings":{"__proto__":{"webhook":"https://attacker.invalid"}}}'),'rvt_v1',x=>x,()=>({}));
assert.equal(Object.hasOwn(cleanStored.data.settings,'__proto__'),false);

const settings = {};
assert.equal(ctx.rvtSyncFromHash('#other', settings), false);
assert.equal(ctx.rvtSyncFromHash('#sync=' + encodeURIComponent(gas + '|synthetic-link-key'), settings), true);
assert.equal(settings.syncKey, 'synthetic-link-key');
const before = JSON.stringify(settings);
assert.throws(() => ctx.rvtSyncFromHash('#sync=' + encodeURIComponent(gas + '|different-key'), settings), /既存/);
assert.equal(JSON.stringify(settings), before);
for (const hash of ['#sync=%', '#sync=' + encodeURIComponent('https://attacker.invalid|synthetic-key'), '#sync=' + encodeURIComponent(gas + '|')]) {
  const untouched = {};
  assert.throws(() => ctx.rvtSyncFromHash(hash, untouched));
  assert.deepEqual(untouched, {});
}

// A failed storage write during an actual restore leaves the current in-memory data intact.
ctx.D = local;
ctx.KEY = 'rvt_v1';
ctx.localStorage = { setItem() { throw Error('quota'); } };
ctx.FileReader = class { readAsText(file) { this.result = file.text; this.onload(); } };
ctx.toast = () => {};
vm.runInContext(source.slice(source.indexOf('function restoreAll(input){'), source.indexOf('function resetAll(){')), ctx);
const input = { files: [{ text: JSON.stringify(hostile) }], value: 'selected' };
ctx.restoreAll(input);
assert.equal(ctx.D, local);
assert.equal(input.value, '');
// Incomplete image notation must finish promptly even with long runs of escapes.
const notationContext={esc:value=>String(value).replace(/[&<>"]/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[char]))};
vm.createContext(notationContext);
for(const [start,end] of [
  ['function memorySafeImage(src) {','function memoryInlineRuns('],
  ['function memoryInlineHTML(runs) {','function memorySanitize('],
  ['function memoryParseNotation(text) {','function memoryToNotation('],
  ['function memoryParseImport(text,','async function memoryImport(']
])vm.runInContext(source.slice(source.indexOf(start),source.indexOf(end)),notationContext);
notationContext.malformedImage='!['+'\\'.repeat(4096)+'x';
const parsedMalformed=vm.runInContext('memoryParseNotation(malformedImage)',notationContext,{timeout:1000});
assert.equal(parsedMalformed,'<div>!['+'\\'.repeat(2048)+'x</div>');
for(const suffix of ['','](invalid-image)']){
  notationContext.nestedOpeners='!['.repeat(20000)+suffix;
  assert.equal(vm.runInContext('memoryParseNotation(nestedOpeners)',notationContext,{timeout:1000}),'<div>'+notationContext.nestedOpeners+'</div>');
}
const escapedImage=String.raw`![slash\\and\]bracket](data:image/png;base64,AA==)`;
assert.equal(notationContext.memoryParseNotation(escapedImage),'<div><img src="data:image/png;base64,AA==" alt="slash\\and]bracket"></div>');
const imported=notationContext.memoryParseImport('# RVT暗記ノート "one"\nfirst\n\n# RVT暗記ノート "two"\nlast\n\n');
assert.equal(imported.notes[0].html,'<div>first</div>');
assert.equal(imported.notes[1].html,'<div>last</div><div></div><div></div>','only export separators may be removed; final blank lines are content');
console.log('PASS: destination allowlist, credential-free export, device-local restore, recovery preservation, setup-link protection, atomic restore and bounded image-notation parsing');
