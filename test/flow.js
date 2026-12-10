const puppeteer = require('/home/claude/tools/node_modules/puppeteer-core'); const fs = require('fs');
(async () => {
  const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'] });
  const p = await b.newPage(); await p.setViewport({ width: 1440, height: 900 }); const errs = [];
  p.on('pageerror', e => errs.push('pageerror: ' + e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text().slice(0, 200)); });
  await p.goto('http://localhost:8765/index.html', { waitUntil: 'networkidle2' }); await new Promise(r => setTimeout(r, 2500));
  await p.keyboard.press('Escape'); await p.keyboard.press('Escape');
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  // video upload
  const [chooser] = await Promise.all([p.waitForFileChooser(), p.evaluate(() => document.querySelector('#fileIn').click())]);
  await chooser.accept(['/home/claude/stipple/test/clip.mp4']); await sleep(2500);
  await p.click('[data-id=rgb-glitch]'); await sleep(400); await p.click('[data-id=crt]'); await sleep(1500);
  await p.screenshot({ path: 'f-video.png' });
  console.log('video:', await p.evaluate(() => ({ kind: __stipple.S.src.kind, w: __stipple.S.src.w, paused: __stipple.S.src.el.paused, vidbar: !document.querySelector('#vidbar').classList.contains('hidden') })));
  // compare + crop
  await p.keyboard.press('c'); await sleep(600); await p.screenshot({ path: 'f-compare.png' }); await p.keyboard.press('c');
  await p.click('#cropBtn'); await sleep(300); await p.evaluate(() => document.querySelector('.tooltabs')); await p.evaluate(() => { [...document.querySelectorAll('.shapes button')].find(b => b.dataset.a === '9:16').click(); }); await sleep(900); await p.screenshot({ path: 'f-crop.png' });
  await p.keyboard.press('Escape'); await sleep(300);
  // save project & reopen modal
  await p.evaluate(() => { document.querySelector('#projName').value = 'Glitch TV test'; }); await p.click('#saveBtn'); await sleep(1500);
  await p.click('#projectsBtn'); await sleep(1200); await p.screenshot({ path: 'f-projects.png' }); await p.keyboard.press('Escape');
  // backgrounds library
  await p.click('#viewAllBtn'); await sleep(2500); await p.screenshot({ path: 'f-bgs.png' }); await p.keyboard.press('Escape');
  // light theme + remix
  await p.click('#themeBtn'); await p.keyboard.press('r'); await sleep(1500); await p.screenshot({ path: 'f-light.png' }); await p.click('#themeBtn');
  // undo/redo
  console.log('undo:', await p.evaluate(() => { const n0 = __stipple.S.stack.length; undo(); const n1 = __stipple.S.stack.map(i => i.fxId).join(','); redo(); return { n0, afterUndo: n1, afterRedo: __stipple.S.stack.map(i => i.fxId).join(',') }; }));
  console.log(errs.length ? errs.join('\n') : 'no errors'); await b.close();
})();
