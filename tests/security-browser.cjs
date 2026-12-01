const { chromium, webkit } = require('playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const http = require('node:http');
const { serveApp } = require('./helpers/app-source.cjs');

(async () => {
  const server = http.createServer(serveApp);
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const origin = 'http://127.0.0.1:' + server.address().port;
  const engine = process.env.RVT_BROWSER === 'webkit' ? webkit : chromium;
  let browser;
  try {
    browser = await engine.launch({
      executablePath: process.env.RVT_BROWSER_PATH || (process.platform === 'darwin' && engine === chromium ? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' : undefined),
      headless: true
    });
    for (const width of [380, 1280]) {
      const context = await browser.newContext({ viewport: { width, height: 900 }, acceptDownloads: true });
      const localSettings = {
        apiKey: 'synthetic-device-openai-key', syncUrl: 'https://script.google.com/macros/s/synthetic-device/exec',
        syncKey: 'synthetic-device-passphrase', autoSync: false,
        notionBridgeUrl: 'https://script.google.com/macros/s/synthetic-notion/exec', notionBridgeKey: 'synthetic-device-notion-key',
        webhook: 'https://script.google.com/macros/s/synthetic-webhook/exec', youTubeAudio: true,
        sound: false, moti: false
      };
      await context.addInitScript(settings => {
        window.__xss = 0;
        window.__csp = [];
        document.addEventListener('securitypolicyviolation', event => window.__csp.push(event.effectiveDirective));
        if (!localStorage.getItem('rvt_v1')) localStorage.setItem('rvt_v1', JSON.stringify({
          schemaVersion: 17, xp: 1234,
          routines: [{ id: 'synthetic-old-routine', name: '以前のルーチン', emoji: '🌅', steps: [{ id: 'synthetic-old-step', name: '水を飲む', sec: 60, texts: [] }] }],
          simpleNotes: [{ id: 'synthetic-old-note', title: '以前のメモ', body: '保存済みの本文', createdAt: 1, updatedAt: 1 }],
          settings
        }));
      }, localSettings);
      const page = await context.newPage(), errors = [], external = [];
      page.on('pageerror', error => errors.push(error.message));
      await page.route('**/*', route => {
        const url = route.request().url();
        if (url.startsWith(origin) || url.startsWith('blob:' + origin + '/')) return route.continue();
        if (url.startsWith(localSettings.syncUrl + '?') && new URL(url).searchParams.get('action') === 'events') {
          return route.fulfill({ contentType: 'application/json', body: JSON.stringify({ ok: true, events: [] }) });
        }
        external.push(url); return route.abort();
      });
      await page.goto(origin);
      await page.waitForFunction(() => typeof D !== 'undefined' && document.querySelector('#routineList .rcard'));
      assert.deepEqual(await page.evaluate(() => ({ name: D.routines[0].name, xp: D.xp, note: D.simpleNotes[0].body })), { name: '以前のルーチン', xp: 1234, note: '保存済みの本文' });
      const policy = await page.locator('meta[http-equiv="Content-Security-Policy"]').getAttribute('content');
      assert.match(policy, /script-src\s+'self'/);
      assert.match(policy, /script-src-attr\s+'none'/);
      assert(!/script-src[^;]*(?:unsafe-inline|unsafe-eval)/.test(policy));
      assert.equal(await page.locator('script:not([src])').count(), 0);
      for (const screen of ['scr-lifelog', 'scr-memory', 'scr-notes', 'scr-prog', 'scr-meal', 'scr-life', 'scr-set', 'scr-home']) {
        await page.locator(`.tabbar [data-scr="${screen}"]`).click();
        await page.waitForFunction(id => document.getElementById(id).classList.contains('active'), screen);
        if (screen === 'scr-memory') await page.waitForFunction(() => memoryState.ready);
      }
      assert.equal(await page.evaluate(() => [...document.querySelectorAll('*')].some(element => [...element.attributes].some(attribute => /^on/i.test(attribute.name)))), false, 'rendered screens contain no inline event attributes');
      assert.deepEqual(await page.evaluate(() => window.__csp), [], 'normal navigation complies with CSP');

      await page.locator('.tabbar [data-scr="scr-life"]').click();
      await page.locator('#lifeBasics [data-life-key="startYear"]').fill('2027');
      await page.locator('#lifeBasics [data-life-key="endYear"]').fill('2030');
      await page.locator('#lifeBasics [data-life-key="assets"]').fill('250');
      await page.locator('#lifeIncome [data-life-key="amount"]').first().fill('30');
      assert.deepEqual(await page.evaluate(() => ({ start: D.lifePlan.startYear, end: D.lifePlan.endYear, assets: D.lifePlan.assets, amount: D.lifePlan.entries[0].amount })), { start: 2027, end: 2030, assets: 250, amount: 30 }, 'dynamic field actions preserve null and numeric argument types');
      await page.locator('.tabbar [data-scr="scr-meal"]').click();
      await page.evaluate(() => { startFreeMealSession('動作確認の食事'); mealState.beforeOpen = true; renderMealCard(); });
      await page.locator('#mealCard').getByRole('group', { name: '空腹の強さ', exact: true }).getByRole('button', { name: '6', exact: true }).click();
      assert.equal(await page.evaluate(() => activeMealSession().before.hunger), 6);
      await page.locator('#mealCard').getByRole('button', { name: '🍽 食べ終わった', exact: true }).click();
      await page.locator('#mealCard').getByRole('group', { name: 'もっと食べたい気持ちの強さ（5段階）', exact: true }).getByRole('button', { name: '4', exact: true }).click();
      assert.equal(await page.evaluate(() => activeMealSession().afterMeal.urge), 4, 'allowlisted dynamic callback receives the numeric argument');
      await page.evaluate(() => { closeMealSession(); startLocFlow(); });
      await page.locator('#locCard').getByRole('button', { name: '食べ始め', exact: true }).click();
      await page.locator('#locCard').getByRole('button', { name: '食事が終わる', exact: true }).click();
      await page.locator('#locCard').getByRole('button', { name: /詳しく記録/ }).click();
      await page.locator('#locCard').getByRole('button', { name: '速度が上がった', exact: true }).click();
      assert.deepEqual(await page.evaluate(() => ({ onset: mealState.locDraft.onset, triggers: mealState.locDraft.triggers, features: mealState.locDraft.features })), { onset: 'first_bite', triggers: ['meal_ending'], features: ['faster'] }, 'LOC dynamic callbacks resolve only through the allowlist');
      await page.evaluate(() => closeLocFlow());

      // Exercise the real download and file-input restore path using synthetic data.
      await page.locator('.tabbar [data-scr="scr-set"]').click();
      const downloadReady = page.waitForEvent('download');
      await page.getByRole('button', { name: '全データJSONバックアップ', exact: true }).click();
      const download = await downloadReady;
      const backup = JSON.parse(fs.readFileSync(await download.path(), 'utf8').replace(/^\uFEFF/, ''));
      for (const name of ['apiKey', 'syncUrl', 'syncKey', 'autoSync', 'notionBridgeUrl', 'notionBridgeKey', 'webhook', 'youTubeAudio']) assert(!Object.hasOwn(backup.settings, name), 'backup excludes ' + name);
      assert.equal(backup.routines[0].name, '以前のルーチン');

      const dangerousId = `');window.__xss=99;//\"<img src=x onerror=window.__xss=99>`;
      const restore = {
        routines: [{ id: 'synthetic-restored-routine', name: '復元したルーチン', emoji: '📝', steps: [{ id: 'synthetic-restored-step', name: '一歩', sec: 60, texts: [] }] }],
        journeyLogs: [{ id: dangerousId, type: 'stopped', choice: 'saved', routineId: 'synthetic-restored-routine', routineName: '復元したルーチン', at: Date.now(), updatedAt: Date.now() }],
        mealTemplates: [{ id: dangerousId, name: '安全性テストの食事', emoji: '🍽', items: [], updatedAt: Date.now() }],
        foodRules: [{ id: dangerousId, text: '安全性テストのルール', pinned: true, updatedAt: Date.now() }],
        settings: { apiKey: 'synthetic-incoming-key', syncUrl: 'https://evil.invalid/exec', syncKey: 'synthetic-incoming-passphrase', autoSync: true, notionBridgeUrl: 'https://evil.invalid/notion', notionBridgeKey: 'synthetic-incoming-notion', webhook: 'https://evil.invalid/hook', youTubeAudio: false }
      };
      await page.locator('#jsonFile').setInputFiles({ name: 'synthetic-backup.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(restore)) });
      await page.waitForFunction(() => D.routines[0].name === '復元したルーチン');
      const preserved = await page.evaluate(() => rvtDeviceSettings(D.settings));
      for (const name of Object.keys(preserved)) assert.equal(preserved[name], localSettings[name], 'restore preserves local ' + name);
      await page.locator('.tabbar [data-scr="scr-home"]').click();
      await page.locator('#journeyCard').getByRole('button', { name: '再開しない' }).click();
      assert.equal(await page.evaluate(() => D.journeyLogs[0].choice), 'dismissed', 'hostile ID remains a string argument');
      await page.evaluate(() => openManage('mealTemplates'));
      await page.locator('#mealTemplateManageList .meal-tpl-row').filter({ hasText: '安全性テストの食事' }).getByRole('button', { name: '編集' }).click();
      await page.locator('.meal-edit-name').fill('変更できた食事');
      await page.locator('.meal-template-editor').getByRole('button', { name: '保存' }).click();
      assert.equal(await page.evaluate(id => D.mealTemplates.find(item => item.id === id).name, dangerousId), '変更できた食事');
      await page.locator('.tabbar [data-scr="scr-meal"]').click();
      await page.evaluate(() => renderMealRules());
      assert.equal(await page.locator('#mealStart img,#mealRules img').count(), 0, 'template and rule IDs cannot inject markup');
      assert.equal(await page.evaluate(() => window.__xss), 0);

      assert.deepEqual(await page.evaluate(() => window.__csp), [], 'hostile IDs remain inert during rendering');
      await page.locator('.tabbar [data-scr="scr-memory"]').click();
      await page.waitForFunction(() => memoryState.ready);
      const sanitized = await page.evaluate(() => {
        const container = document.createElement('div');
        container.innerHTML = memorySanitize('<div onclick="window.__xss=1">本文<script>window.__xss=1</script><img src=x onerror="window.__xss=1"><a href="javascript:window.__xss=1">危険</a></div>');
        return { text: container.textContent, forbidden: container.querySelectorAll('script,[onclick],[onerror],[href^="javascript:"]').length };
      });
      assert.equal(sanitized.forbidden, 0);
      assert(sanitized.text.includes('本文'));
      assert.equal(await page.evaluate(() => window.__xss), 0, 'discarded rich-text handlers never execute');
      assert((await page.evaluate(() => window.__csp)).every(directive => directive === 'script-src-attr'), 'only discarded handler attributes may report CSP violations during parsing');
      await page.evaluate(() => { window.__csp = []; });

      // Confirm browser enforcement itself, even if a future renderer misses escaping.
      await page.evaluate(() => {
        const script = document.createElement('script'); script.textContent = 'window.__xss=1'; document.body.append(script);
        const button = document.createElement('button'); button.setAttribute('onclick', 'window.__xss=2'); document.body.append(button); button.click();
        const unknown = document.createElement('button'); unknown.setAttribute('data-action-click', 'window.__xss=3'); document.body.append(unknown); unknown.click();
        script.remove(); button.remove(); unknown.remove();
      });
      await page.waitForFunction(() => window.__csp.length >= 2);
      assert.equal(await page.evaluate(() => window.__xss), 0);
      assert.deepEqual(errors, []);
      assert.deepEqual(external, [], 'no calls beyond the device-configured calendar read');
      console.log(`PASS: ${process.env.RVT_BROWSER || 'chromium'} ${width}px CSP enforcement, screen navigation, old data, actual safe backup/restore, hostile IDs and rich-text sanitation`);
      await context.close();
    }

    const recovery = await browser.newContext();
    await recovery.addInitScript(() => {
      if (!localStorage.getItem('synthetic-recovery-seeded')) {
        localStorage.setItem('rvt_v1', '{broken synthetic data');
        localStorage.setItem('synthetic-recovery-seeded', '1');
      }
    });
    const recoveryPage = await recovery.newPage();
    await recoveryPage.route('**/*', route => route.request().url().startsWith(origin) ? route.continue() : route.abort());
    await recoveryPage.goto(origin);
    await recoveryPage.waitForFunction(() => typeof D !== 'undefined');
    assert(await recoveryPage.evaluate(() => Object.keys(localStorage).some(key => key.startsWith('rvt_v1_recovery_') && localStorage.getItem(key) === '{broken synthetic data')), 'malformed storage is retained before recovery');
    await recovery.close();
    console.log('PASS: damaged local storage recovery keeps original data');
  } finally {
    if (browser) await browser.close();
    await new Promise(resolve => server.close(resolve));
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
