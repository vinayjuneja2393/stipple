const puppeteer = require('/home/claude/tools/node_modules/puppeteer-core');
const fs = require('fs');
(async () => {
  const [files, out, only, img] = process.argv.slice(2);
  const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--allow-file-access-from-files', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const p = await b.newPage();
  p.on('console', m => { const t = m.text(); if (m.type() === 'error' && !t.includes('failed')) console.log('[console]', t.slice(0, 300)); });
  p.on('pageerror', e => console.log('[pageerror]', e.message));
  let url = 'file:///home/claude/stipple/test/harness.html?w=' + (process.env.W||320) + '&files=' + files + (only ? '&only=' + only : '') + (img ? '&img=' + img : '');
  await p.goto(url);
  await p.waitForFunction('window.__report', { timeout: 600000 });
  const rep = await p.evaluate('window.__report');
  const sheet = await p.evaluate('window.__sheet');
  if (sheet) fs.writeFileSync(out, Buffer.from(sheet.split(',')[1], 'base64'));
  for (const r of rep) { if (r.fatal) console.log('FATAL', r.fatal); else if (!r.ok) console.log('BROKEN', r.id, (r.err || '').split('\n').slice(0, 4).join(' | ')); }
  console.log('effects:', rep.length, 'broken:', rep.filter(r => r.ok === false).length, 'slow>150ms:', rep.filter(r => r.ms > 150).map(r => r.id + ':' + r.ms).join(' '));
  console.log('dark/blank:', rep.filter(r => r.mean !== undefined && (r.mean < 6 || r.mean > 250)).map(r => r.id + ':' + r.mean).join(' '));
  await b.close();
})();
