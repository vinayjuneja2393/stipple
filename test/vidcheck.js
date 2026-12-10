const puppeteer = require('/home/claude/tools/node_modules/puppeteer-core'); const fs = require('fs');
(async () => {
  const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await b.newPage(); await p.setViewport({ width: 1440, height: 900 });
  await p.goto('http://localhost:8765/index.html', { waitUntil: 'networkidle2' }); await new Promise(r => setTimeout(r, 2500));
  await p.keyboard.press('Escape'); await p.keyboard.press('Escape');
  const b64 = await p.evaluate(async () => {
    const { S, Exporter } = window.__stipple; addEffect('nebula'); S.stack[0].motion.enabled = true;
    Object.assign(Exporter.opts, { kind: 'video', vidRes: '720', fps: '30', dur: '3', vidFmt: 'video/mp4' });
    return await new Promise(res => { window.download = async (blob) => { const buf = new Uint8Array(await blob.arrayBuffer()); let s = ''; for (let i = 0; i < buf.length; i += 32768) s += String.fromCharCode.apply(null, buf.subarray(i, i + 32768)); res(btoa(s)); }; Exporter.open(); document.querySelector('.exportpop .btn.primary').click(); });
  });
  fs.writeFileSync('/home/claude/stipple/test/out.mp4', Buffer.from(b64, 'base64')); await b.close();
})();
