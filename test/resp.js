const puppeteer = require('/home/claude/tools/node_modules/puppeteer-core');
(async () => {
  const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await b.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  for (const [w, h] of [[1024, 768], [768, 1024]]) {
    await p.setViewport({ width: w, height: h });
    await p.goto('http://localhost:8765/index.html', { waitUntil: 'networkidle2' }); await new Promise(r => setTimeout(r, 2000));
    await p.keyboard.press('Escape'); await p.evaluate(() => { addEffect('cmyk-halftone'); });
    await new Promise(r => setTimeout(r, 1200));
    const ov = await p.evaluate(() => document.documentElement.scrollWidth > innerWidth);
    console.log(w, 'hscroll', ov);
    await p.screenshot({ path: `r${w}.png` });
  }
  console.log(errs.join('\n') || 'no errors'); await b.close();
})();
