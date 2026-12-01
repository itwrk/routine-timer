import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const root = fileURLToPath(new URL('..', import.meta.url));
const check = process.argv.includes('--check');
const manifest = JSON.parse(await readFile(path.join(root, 'src/manifest.json'), 'utf8'));
const read = file => readFile(path.join(root, file), 'utf8');
async function bundle(files) {
  for (const file of files) {
    if (!/^src\/[\w./-]+$/.test(file) || file.split('/').includes('..')) throw new Error('Invalid source path');
  }
  return (await Promise.all(files.map(async file => `/* Source: ${file} */\n${await read(file)}`))).join('\n');
}
// No package/plugin code executes during the build. Preserve the established
// initialization order and function hoisting while maintaining feature sources.
const js = await bundle(manifest.scripts);
const css = await bundle(manifest.styles);
const digest = value => createHash('sha256').update(value).digest('hex').slice(0,16);
const html = (await read('src/index.html'))
  .replace('{{APP_JS}}', `assets/app.js?v=${digest(js)}`)
  .replace('{{APP_CSS}}', `assets/app.css?v=${digest(css)}`);
if (/\{\{APP_/.test(html)) throw new Error('Unresolved template placeholder');
await mkdir(path.join(root,'assets'),{recursive:true});
for (const [file, content] of [['assets/app.js',js],['assets/app.css',css],['index.html',html]]) {
  if (check) {
    let current;
    try { current = await read(file); } catch { throw new Error(`${file} is missing. Run npm run build.`); }
    if (current !== content) throw new Error(`${file} is outdated. Run npm run build.`);
  } else await writeFile(path.join(root,file),content);
}
console.log(check ? 'Build output matches source.' : 'Built HTML, JavaScript and CSS (no runtime dependencies).');
