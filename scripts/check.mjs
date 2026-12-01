import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { resolve, relative, extname, sep } from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const read = file => readFileSync(resolve(root, file), 'utf8');
const html = read('index.html');
const walk = directory => readdirSync(resolve(root, directory), { withFileTypes: true })
  .flatMap(entry => entry.isDirectory() ? walk(directory + '/' + entry.name) : [directory + '/' + entry.name]);
assert(existsSync(resolve(root, '.nojekyll')), '.nojekyll must remain present');
assert(!/<style\b/i.test(html), 'Keep styles in external CSS files');
const linkedScripts = [];
for (const [tag, attributes, code] of html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script\b[^>]*>/gi)) {
  const src = attributes.match(/\bsrc=["']([^"']+)["']/i)?.[1];
  assert(src && !code.trim(), 'Only external scripts are allowed');
  assert(!/^(?:[a-z]+:|\/\/)/i.test(src), 'Runtime scripts must be hosted with this app');
  const scriptPath = resolve(root, src.split(/[?#]/)[0]);
  assert(!relative(root, scriptPath).startsWith('..' + sep), 'Script path must stay inside repository');
  assert(existsSync(scriptPath), 'Missing runtime script: ' + src);
  linkedScripts.push(relative(root, scriptPath));
}
assert(linkedScripts.length, 'At least one external script is required');
const sourceFiles = walk('src').filter(file => ['.js', '.mjs'].includes(extname(file)));
assert(sourceFiles.length > 1, 'Application source must be separated by responsibility');
const js = linkedScripts.map(read).join('\n');
const production = [html, ...sourceFiles.map(read), js].join('\n');
assert(!/\son[a-z]+\s*=\s*["']/i.test(production), 'Inline event attributes are forbidden; use registered actions/listeners');
assert(!/\b(?:eval\s*\(|new\s+Function\s*\()/m.test(production), 'Dynamic JavaScript evaluation is forbidden');
const registeredActions = new Set([...read('src/core/actions.js').matchAll(/'([^']+)': function\(event, args\)/g)].map(match => match[1]));
for (const [, name] of production.matchAll(/data-action-(?:click|change|input|pointerdown|keydown|blur)="([^"]+)"/g)) {
  assert(registeredActions.has(name), 'Unregistered DOM action: ' + name);
}
assert(!/\b(?:prompt|confirm|alert)\s*\(/m.test(production), 'Browser modal dialogs are forbidden');
const preset = js.match(/\bconst\s+PRESET_SYNC\s*=\s*\{([\s\S]*?)\};/);
assert(preset && /\bkey\s*:\s*(['"])\1/.test(preset[1]), 'PRESET_SYNC.key must be empty');
const csp = html.match(/<meta\b[^>]*http-equiv="Content-Security-Policy"[^>]*content="([^"]+)"[^>]*>/i)?.[1];
assert(csp, 'A Content Security Policy is required');
assert(/(?:^|;)\s*script-src\s+'self'\s*(?:;|$)/.test(csp), 'script-src must allow only self');
assert(/(?:^|;)\s*script-src-attr\s+'none'\s*(?:;|$)/.test(csp), 'Inline event execution must be blocked');
assert(/(?:^|;)\s*object-src\s+'none'\s*(?:;|$)/.test(csp), 'Plugin content must be blocked');
assert(/(?:^|;)\s*base-uri\s+'none'\s*(?:;|$)/.test(csp), 'Base URL replacement must be blocked');
const manifest = JSON.parse(read('package.json'));
assert.equal(Object.keys(manifest.dependencies || {}).length, 0, 'Review any new runtime dependency before adding it');
for (const version of Object.values(manifest.devDependencies || {})) {
  assert(/^\d+\.\d+\.\d+$/.test(version), 'Development dependencies must use exact versions and a lockfile');
}
assert(/(?:^|\n)ignore-scripts=true(?:\n|$)/.test(read('.npmrc')), 'Package installation hooks must stay disabled');
for (const file of walk('.github/workflows').filter(file => /\.ya?ml$/.test(file))) {
  const workflow = read(file);
  assert(!/\bpull_request_target\s*:/.test(workflow), 'Do not run untrusted pull request code with privileged triggers');
  for (const [, action] of workflow.matchAll(/\buses:\s+([^\s#]+)/g)) {
    assert(/^[\w.-]+\/[\w./-]+@[a-f0-9]{40}$/.test(action), `${file}: Actions must be pinned to a full commit SHA`);
  }
}
for (const file of new Set([...sourceFiles, ...linkedScripts, ...walk('scripts').filter(file => file.endsWith('.mjs'))])) {
  const result = spawnSync(process.execPath, ['--check', file], { cwd: root, encoding: 'utf8' });
  assert.equal(result.status, 0, `${file}: ${result.stderr || result.error?.message || 'syntax check failed'}`);
}
const result = spawnSync(process.execPath, ['scripts/build.mjs', '--check'], { cwd: root, encoding: 'utf8' });
assert.equal(result.status, 0, result.stdout + result.stderr || result.error?.message || 'Generated files differ from source');
console.log('PASS: syntax, external assets, CSP, credentials, .nojekyll and reproducible build');
