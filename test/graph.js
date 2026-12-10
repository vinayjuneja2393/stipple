const puppeteer = require('/home/claude/tools/node_modules/puppeteer-core');
(async () => {
  const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await b.newPage(); await p.setViewport({ width: 1440, height: 900 }); const errs = [];
  p.on('pageerror', e => errs.push('pageerror: ' + e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text().slice(0, 200)); });
  await p.goto('http://localhost:8765/index.html', { waitUntil: 'networkidle2' }); await new Promise(r => setTimeout(r, 2500));
  await p.keyboard.press('Escape'); await p.keyboard.press('Escape');
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  await p.click('[data-id=halftone]'); await sleep(500);
  await p.click('.tab[data-tab=graph]'); await sleep(1500);
  await p.evaluate(() => {
    const G = __stipple.Graph, S = __stipple.S;
    const n1 = S.graph.nodes.find(n => n.type === 'effect');
    const media = { id: 'm1', type: 'media', x: 0, y: 420, media: { gen: { kind: 3, seed: 5 } } };
    const fx2 = { id: 'e2', type: 'effect', x: 300, y: 420, item: { uid: 'u2', fxId: 'ascii-glow', controls: { ...FX.byId['ascii-glow'].defaults }, visible: true, motion: { enabled: false, preset: 'flow', speed: 1, intensity: 1 } } };
    const blend = { id: 'b1', type: 'blend', x: 600, y: 200, mode: 'Screen', amount: 0.9 };
    S.graph.nodes.push(media, fx2, blend);
    S.graph.edges = S.graph.edges.filter(e => e.to !== 'out');
    S.graph.edges.push({ from: n1.id, to: 'b1', port: 'a' }, { from: 'm1', to: 'e2', port: 'in' }, { from: 'e2', to: 'b1', port: 'b' }, { from: 'b1', to: 'out', port: 'in' });
    G.render(); G.tidy();
  });
  await sleep(3000); await p.screenshot({ path: 'g-blend.png' });
  // graph webm export
  const r = await p.evaluate(async () => { const X = __stipple.Exporter; Object.assign(X.opts, { kind: 'video', vidRes: '720', fps: '24', dur: '3', vidFmt: 'video/webm' }); return await new Promise(res => { window.download = (blob, n) => res({ size: blob.size, n }); X.open(); document.querySelector('.exportpop .btn.primary').click(); setTimeout(() => res('timeout'), 60000); }); });
  console.log('graph export', JSON.stringify(r));
  await p.screenshot({ path: 'g-export.png' });
  console.log(errs.length ? errs.join('\n') : 'no errors'); await b.close();
})();
