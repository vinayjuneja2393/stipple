// Inline everything into dist/index.html
const fs = require('fs'), path = require('path');
const R = p => fs.readFileSync(path.join(__dirname, p), 'utf8');
const samplesDir = path.join(__dirname, 'samples');
const samples = fs.readdirSync(samplesDir).filter(f => f.endsWith('.jpg')).sort().map(f => ({ name: f.replace(/^\d+-|\.jpg$/g, ''), src: 'data:image/jpeg;base64,' + fs.readFileSync(path.join(samplesDir, f)).toString('base64') }));
const effects = ['basic', 'pixel', 'ascii', 'color', 'light', 'print', 'artistic', 'texture', 'distort', '3d', 'glitch', 'retro', 'premium', 'extra'];
const parts = [
  'src/vendor/mp4-muxer.min.js', 'src/vendor/webm-muxer.min.js',
  'src/js/glsl.js', 'src/js/engine.js', 'src/js/fx.js', ...effects.map(e => `src/js/effects/${e}.js`),
  'src/js/app/icons.js', 'src/js/app/backgrounds.js', 'src/js/app/core.js', 'src/js/app/panels.js', 'src/js/app/tools.js', 'src/js/app/export.js', 'src/js/app/graph.js', 'src/js/app/main.js',
];
let js = parts.map(p => `/* ---- ${p} ---- */\n` + R(p)).join('\n;\n');
js = js.replace('/* ---- src/js/app/icons.js ---- */', `const SAMPLES = ${JSON.stringify(samples)};\n/* ---- src/js/app/icons.js ---- */`);
js = js.replace(/<\/script/gi, '<\\/script');
let html = R('src/index.html');
html = html.split('/*__CSS__*/').join(R('src/css/app.css'));
html = html.split('/*__JS__*/').join(js);
fs.mkdirSync(path.join(__dirname, 'dist'), { recursive: true });
fs.writeFileSync(path.join(__dirname, 'dist/index.html'), html);
// also a split dev build for testing (no samples inline needed)
console.log('dist/index.html', (html.length / 1024).toFixed(0) + ' KB', 'samples:', samples.length);
