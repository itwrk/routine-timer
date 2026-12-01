import { readdirSync } from 'node:fs';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const mode = process.argv[2] || 'unit';
if (!['unit', 'browser'].includes(mode)) throw new Error('Usage: node scripts/test.mjs unit|browser [file-name-filter]');
const filter = process.argv[3] || '';
const files = readdirSync(new URL('../tests/', import.meta.url))
  .filter(file => mode === 'browser' ? file.endsWith('-browser.cjs') : file.endsWith('.test.cjs'))
  .filter(file => file.includes(filter))
  .sort();
if (!files.length) throw new Error(`No ${mode} suites match the requested filter`);

let failures = 0;
for (const file of files) {
  console.log(`\n▶ ${file}`);
  const success = await new Promise(resolve => {
    const child = spawn(process.execPath, ['tests/' + file], { cwd: root, env: process.env, stdio: 'inherit' });
    let timedOut = false;
    const timeout = setTimeout(() => {
      timedOut = true;
      console.error(`Timed out: ${file}`);
      child.kill('SIGKILL');
    }, mode === 'browser' ? 180000 : 60000);
    child.once('error', error => {
      clearTimeout(timeout);
      console.error(error.message);
      resolve(false);
    });
    child.once('close', code => {
      clearTimeout(timeout);
      resolve(code === 0 && !timedOut);
    });
  });
  if (!success) failures++;
}
console.log(`\n${files.length - failures}/${files.length} ${mode} suites passed.`);
process.exitCode = failures ? 1 : 0;
