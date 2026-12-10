// ===== Welcome, tour, shortcuts, menu, tabs, keyboard, startup =====
const Tour = {
  welcome() {
    const nNew = FX.list.filter(f => f.isNew).length;
    const bg = el(`<div class="modal-bg"><div class="modal" role="dialog" aria-modal="true" aria-label="Welcome to Stipple"><button class="iconbtn x" aria-label="Close">${icon('x')}</button><div class="welcome">
      <div class="art"><canvas id="wHero"></canvas></div>
      <div class="copy"><span class="k">1655/Lab-06 · Stipple</span><h2>Make any photo or clip look made, not filtered.</h2>
        <p>${FX.list.length} real-time effects, ${nNew} of them new. Everything runs on your GPU, nothing is uploaded.</p>
        <ul>
          <li>${icon('layers')}<span><b>Stack up to five effects</b> and drag to reorder them.</span></li>
          <li>${icon('sliders')}<span><b>Simple controls first.</b> The rest sit under “More settings”.</span></li>
          <li>${icon('motion')}<span><b>Animate</b> with Breathe, Pulse or Flow, and export seamless MP4 loops.</span></li>
          <li>${icon('node')}<span><b>Graph view</b> when you want to wire effects together.</span></li>
        </ul>
        <div class="go"><button class="btn accent" id="wGo">Start creating</button><button class="btn ghost" id="wTour">Quick tour</button></div></div>
    </div></div></div>`);
    document.body.appendChild(bg);
    const close = tour => { bg.remove(); LS.set('welcomed', true); if (tour) setTimeout(() => this.start(), 250); };
    bg.querySelector('.x').onclick = () => close(false); bg.querySelector('#wGo').onclick = () => close(false); bg.querySelector('#wTour').onclick = () => close(true); bg.onclick = e => { if (e.target === bg) close(false); };
    bg.addEventListener('keydown', e => { if (e.key === 'Escape') close(false); });
    const paint = (id, fxId, ctl) => { const c = bg.querySelector('#' + id); const r = c.getBoundingClientRect(); c.width = Math.round(r.width); c.height = Math.round(r.height); const fx = FX.byId[fxId]; thumbEng.resize(c.width, c.height); thumbEng.render([{ fx, controls: { ...fx.defaults, ...(ctl || {}) }, clock: 1.3 }], {}); c.getContext('2d').drawImage(thumbEng.canvas, 0, 0); };
    requestAnimationFrame(() => { paint('wHero', 'wave-lines', { spacing: 9, height: 2.4, line: '#f4f4f0' }); thumbEng.resize(192, 128); });
    bg.querySelector('#wGo').focus();
  },
  steps: [
    ['#left', 'Pick an effect', 'Every effect lives in the panel on the left, grouped by type. Click one and it runs live on your image or video.'],
    ['#addBtn', 'Bring your own media', 'Add a photo or a video, drop a file anywhere, paste from your clipboard, or pick a generated background below.'],
    ['#right', 'Stack up to five', 'Your effects stack up here. Drag to reorder, hide one with the eye, remove with the cross.'],
    ['#rp', 'Tune it live', 'The main settings come first; open “More settings” for the rest. Double-click a number to type it. Pick a Motion preset to animate.'],
    ['#exportBtn', 'Export when it looks right', 'Save a PNG or JPG up to 4K, or a seamless MP4/WebM loop at up to 60 FPS.'],
  ],
  start(i = 0) {
    $$('.tourpop,.tour-ring').forEach(x => x.remove());
    if (i >= this.steps.length) { LS.set('toured', true); return; }
    const [sel, title, text] = this.steps[i]; const t = $(sel); if (!t) return this.start(i + 1);
    const r = t.getBoundingClientRect();
    const ring = el(`<div class="tour-ring" style="left:${r.left - 4}px;top:${r.top - 4}px;width:${r.width + 8}px;height:${r.height + 8}px"></div>`);
    let left = r.right + 14, top = r.top; if (left + 310 > innerWidth) left = r.left - 314; if (left < 10) { left = clamp(r.left, 10, innerWidth - 310); top = r.bottom + 14; } top = clamp(top, 10, innerHeight - 200);
    const pop = el(`<div class="tourpop" style="left:${left}px;top:${top}px"><div class="k">QUICK TOUR · ${i + 1} OF ${this.steps.length}</div><h4>${title}</h4><p>${text}</p><div style="display:flex;justify-content:space-between"><button class="btn ghost sm" data-a="skip">Not now</button><span style="display:flex;gap:6px">${i ? '<button class="btn sm" data-a="prev">Back</button>' : ''}<button class="btn primary sm" data-a="next">${i === this.steps.length - 1 ? 'Done' : 'Next'}</button></span></div></div>`);
    document.body.append(ring, pop);
    pop.onclick = e => { const a = e.target.closest('[data-a]')?.dataset.a; if (a === 'skip') { ring.remove(); pop.remove(); LS.set('toured', true); } if (a === 'next') this.start(i + 1); if (a === 'prev') this.start(i - 1); };
  },
  shortcuts() {
    const keys = [['Undo / Redo', '⌘Z · ⇧⌘Z'], ['Save project', '⌘S'], ['Open photo or video', '⌘O'], ['Export', '⌘E'], ['Paste image', '⌘V'], ['Play / pause', 'Space'], ['Remix effect stack', 'R'], ['Shuffle background', 'B'], ['Compare before / after', 'C'], ['Clean preview', 'H'], ['Search effects', '/'], ['Stack · Graph', '1 · 2'], ['Delete selected', 'Del'], ['Duplicate node (Graph)', '⌘D'], ['Fit graph', 'F'], ['Fine slider drag', 'Shift + drag'], ['This sheet', '?']];
    const bg = el(`<div class="modal-bg"><div class="modal"><div class="modal-h"><h3>Keyboard shortcuts</h3><button class="iconbtn x">${icon('x')}</button></div><div class="kbdgrid">${keys.map(([a, b]) => `<span>${a}</span><kbd>${b}</kbd>`).join('')}</div></div></div>`);
    document.body.appendChild(bg); bg.querySelector('.x').onclick = () => bg.remove(); bg.onclick = e => { if (e.target === bg) bg.remove(); };
  },
};
function openMainMenu(anchor) {
  const r = anchor.getBoundingClientRect(); const q = LS.get('previewMax', 1800);
  const m = el(`<div class="popmenu" style="left:${r.left}px;top:${r.bottom + 6}px">
    <button class="mi" data-a="new">${icon('plus')}<span><b>New project</b></span></button>
    <button class="mi" data-a="open">${icon('image')}<span><b>Open photo or video…</b></span><kbd>⌘O</kbd></button>
    <button class="mi" data-a="save">${icon('save')}<span><b>Save project</b></span><kbd>⌘S</kbd></button>
    <button class="mi" data-a="projects">${icon('folder')}<span><b>All projects…</b></span></button>
    <button class="mi" data-a="copy">${icon('copy')}<span><b>Copy recipe</b><small>Share your stack as JSON</small></span></button>
    <button class="mi" data-a="pasteR">${icon('file')}<span><b>Paste recipe</b><small>Load a stack from JSON</small></span></button>
    <button class="mi" data-a="quality">${icon('eye')}<span><b>Preview quality</b><small>${q <= 1000 ? 'Fast' : q <= 1800 ? 'Balanced' : 'Sharp'} — click to change</small></span></button>
    <button class="mi" data-a="keys">${icon('kbd')}<span><b>Keyboard shortcuts</b></span><kbd>?</kbd></button>
    <button class="mi" data-a="about">${icon('help')}<span><b>About Stipple</b></span></button></div>`);
  document.body.appendChild(m);
  m.onclick = async e => { const a = e.target.closest('[data-a]')?.dataset.a; if (!a) return; m.remove();
    if (a === 'new') Projects.newProject(); if (a === 'open') $('#fileIn').click(); if (a === 'save') Projects.save(); if (a === 'projects') Projects.openModal(); if (a === 'keys') Tour.shortcuts();
    if (a === 'copy') { const rec = { stipple: 1, stack: S.stack.map(({ fxId, controls, motion, visible }) => ({ fxId, controls, motion, visible })), adjust: S.adjust }; try { await navigator.clipboard.writeText(JSON.stringify(rec, null, 1)); toast('Recipe copied ✓'); } catch { recipeBox(JSON.stringify(rec, null, 1)); } }
    if (a === 'pasteR') { let txt; try { txt = await navigator.clipboard.readText(); } catch { return recipeBox(''); } try { const rec = JSON.parse(txt); S.stack = rec.stack.filter(x => FX.byId[x.fxId]).slice(0, MAX_STACK).map(x => ({ ...newItem(x.fxId, x.controls), motion: x.motion || newItem(x.fxId).motion, visible: x.visible !== false })); if (rec.adjust) S.adjust = { ...DEFAULT_ADJUST, ...rec.adjust }; S.selected = S.stack[0]?.uid; commit(); Panels.renderRight(); Library.markActive(); requestRender(); toast('Recipe loaded ✓'); } catch { toast('That is not a Stipple recipe.'); } }
    if (a === 'quality') { const n = q <= 1000 ? 1800 : q <= 1800 ? 2600 : 1000; LS.set('previewMax', n); layoutCanvas(); requestRender(); toast('Preview quality: ' + (n <= 1000 ? 'Fast' : n <= 1800 ? 'Balanced' : 'Sharp')); }
    if (a === 'about') toast(`Stipple · ${FX.list.length} WebGL2 effects · runs fully in your browser`, 3500);
  };
  setTimeout(() => document.addEventListener('click', ev => { if (!m.contains(ev.target)) m.remove(); }, { once: true }));
}
function recipeBox(text) {
  const bg = el(`<div class="modal-bg"><div class="modal" style="width:min(560px,92vw)"><div class="modal-h"><h3>${text ? 'Your recipe' : 'Paste a recipe'}</h3><button class="iconbtn x">${icon('x')}</button></div><div style="padding:0 20px 20px"><textarea class="textarea" style="min-height:220px;font:12px var(--mono)"></textarea><button class="btn primary block">${text ? 'Done' : 'Load recipe'}</button></div></div></div>`);
  document.body.appendChild(bg); const ta = bg.querySelector('textarea'); ta.value = text; if (text) ta.select(); else ta.focus();
  const close = () => bg.remove(); bg.querySelector('.x').onclick = close;
  bg.querySelector('.btn.primary').onclick = () => { if (!text) { try { const rec = JSON.parse(ta.value); S.stack = rec.stack.filter(x => FX.byId[x.fxId]).slice(0, MAX_STACK).map(x => ({ ...newItem(x.fxId, x.controls), motion: x.motion || newItem(x.fxId).motion, visible: x.visible !== false })); if (rec.adjust) S.adjust = { ...DEFAULT_ADJUST, ...rec.adjust }; S.selected = S.stack[0]?.uid; commit(); Panels.renderRight(); Library.markActive(); requestRender(); toast('Recipe loaded ✓'); } catch { return toast('That is not a Stipple recipe.'); } } close(); };
}
function setTab(tab) {
  S.tab = tab; $$('.tab').forEach(t => t.classList.toggle('on', t.dataset.tab === tab));
  const stackEls = ['#left', '#stage', '#right'];
  stackEls.forEach(s => $(s).classList.toggle('hidden', tab !== 'stack'));
  $('#graph').classList.toggle('hidden', tab !== 'graph');
  $('#work').style.gridTemplateColumns = tab === 'stack' ? '' : '1fr';
  if (tab === 'graph') { Graph.ensure(); Graph.render(); requestAnimationFrame(() => Graph.fit()); }
  if (tab === 'stack') { setTimeout(() => { layoutCanvas(); Panels.renderRight(); requestRender(); }, 20); }
  requestRender();
}
function initKeyboard() {
  document.addEventListener('keydown', e => {
    const tag = (e.target.tagName || '').toLowerCase(); if (tag === 'input' || tag === 'textarea' || tag === 'select') return;
    const mod = e.metaKey || e.ctrlKey; const k = e.key.toLowerCase();
    if (mod && k === 'z') { e.preventDefault(); e.shiftKey ? redo() : undo(); return; }
    if (mod && k === 'y') { e.preventDefault(); redo(); return; }
    if (mod && k === 's') { e.preventDefault(); Projects.save(); return; }
    if (mod && k === 'o') { e.preventDefault(); $('#fileIn').click(); return; }
    if (mod && k === 'e') { e.preventDefault(); Exporter.toggle(); return; }
    if (mod && k === 'd' && S.tab === 'graph') { e.preventDefault(); Graph.sel && Graph.duplicate(Graph.sel); return; }
    if (mod) return;
    if (k === ' ') { e.preventDefault(); VideoBar.toggle(); return; }
    if (k === 'escape') { $$('.modal-bg,.popmenu,.picker,.exportpop,.tourpop,.tour-ring').forEach(x => x.remove()); if (S.ui.cropping) { S.ui.cropping = false; $('#cropBtn').classList.remove('on'); Tools.open('stack'); } return; }
    if (k === '?') return Tour.shortcuts();
    if (k === '/') { e.preventDefault(); $('#fxSearch').focus(); return; }
    if (k === '1') return setTab('stack'); if (k === '2') return setTab('graph');
    if (S.tab === 'stack') {
      if (k === 'r') remix(); if (k === 'b') shuffleBackground(); if (k === 'c') Tools.toggleCompare(); if (k === 'h') toggleClean();
      if (k === 'delete' || k === 'backspace') { if (S.inspector === 'stack' && S.selected) removeItem(S.selected); else if ((S.inspector === 'text' || S.inspector === 'shape') && S.selLayer) { S.layers = S.layers.filter(l => l.id !== S.selLayer); S.selLayer = null; Tools.layersDirty = true; commit(); Panels.renderRight(); Tools.layoutOverlay(); requestRender(); } else if (S.inspector === 'mask' && S.selMask) { S.masks = S.masks.filter(m => m.id !== S.selMask); S.selMask = null; commit(); Panels.renderRight(); Tools.layoutOverlay(); requestRender(); } }
    }
    if (S.tab === 'graph') { if (k === 'f') Graph.fit(); if ((k === 'delete' || k === 'backspace') && Graph.sel) Graph.remove(Graph.sel); }
  });
}
function toggleClean() { S.ui.clean = !S.ui.clean; $('#work').classList.toggle('clean', S.ui.clean); $('#floatbar').classList.toggle('hidden', S.ui.clean); $('#cleanBtn').innerHTML = icon(S.ui.clean ? 'eyeOff' : 'eye'); setTimeout(layoutCanvas, 30); requestRender(); }
function applyTheme() { document.documentElement.dataset.theme = S.ui.theme; $('#themeBtn').innerHTML = icon(S.ui.theme === 'dark' ? 'sun' : 'moon'); }
function initDrop() {
  const dz = $('#dropzone'); let n = 0;
  window.addEventListener('dragenter', e => { if ([...e.dataTransfer.types].includes('Files')) { n++; dz.classList.add('on'); } });
  window.addEventListener('dragleave', () => { n = Math.max(0, n - 1); if (!n) dz.classList.remove('on'); });
  window.addEventListener('dragover', e => { if ([...e.dataTransfer.types].includes('Files')) e.preventDefault(); });
  window.addEventListener('drop', e => { if (!e.dataTransfer.files.length) return; e.preventDefault(); n = 0; dz.classList.remove('on'); const f = [...e.dataTransfer.files].find(f => /^(image|video)\//.test(f.type)); if (f) { if (S.tab === 'graph') Graph.addMedia({ url: URL.createObjectURL(f), type: f.type, name: f.name }, Graph.centerWorld()); else loadFile(f); } });
  window.addEventListener('paste', e => { const f = [...(e.clipboardData?.files || [])].find(f => /^(image|video)\//.test(f.type)); if (f) { e.preventDefault(); loadFile(f); } });
}
async function boot() {
  hydrateIcons(); applyTheme();
  $('#menuBtn').onclick = e => { e.stopPropagation(); openMainMenu(e.currentTarget); };
  $('#projectsBtn').onclick = () => Projects.openModal();
  $('#undoBtn').onclick = undo; $('#redoBtn').onclick = redo;
  $('#resetBtn').onclick = () => { S.stack = []; S.selected = null; S.layers = []; S.masks = []; S.adjust = { ...DEFAULT_ADJUST }; S.crop = { aspect: 'original', zoom: 1, x: 0.5, y: 0.5 }; Tools.layersDirty = true; commit(); layoutCanvas(); Panels.renderRight(); Library.markActive(); requestRender(); toast('Canvas reset'); };
  $$('.tab').forEach(t => t.onclick = () => setTab(t.dataset.tab));
  $('#cleanBtn').onclick = toggleClean;
  $('#themeBtn').onclick = () => { S.ui.theme = S.ui.theme === 'dark' ? 'light' : 'dark'; LS.set('theme', S.ui.theme); applyTheme(); };
  $('#tourBtn').onclick = () => Tour.start(); $('#keysBtn').onclick = () => Tour.shortcuts();
  $('#exportBtn').onclick = () => Exporter.toggle();
  $('#saveBtn').onclick = () => Projects.save(); $('#projName').onchange = e => { S.project.name = e.target.value; $('#gProjName').textContent = e.target.value; };
  $('#addBtn').onclick = e => { e.stopPropagation(); openAddMenu(e.currentTarget); };
  $('#shuffleBtn').onclick = shuffleBackground; $('#remixBtn').onclick = remix; $('#viewAllBtn').onclick = () => openBackgrounds();
  $('#fileIn').onchange = e => { const f = e.target.files[0]; e.target.value = ''; if (f) loadFile(f); };
  Library.init(); Tools.init(); VideoBar.init(); Graph.init(); initKeyboard(); initDrop();
  // restore last session's stack/settings, start on a sample photo
  const sess = LS.get('session', null);
  if (SAMPLE_IMGS.length) await useSample(3); else setSourceGen(0, 7);
  if (sess && sess.stack) { try { restore(JSON.stringify(sess)); } catch {} }
  History.last = snapshot();
  layoutCanvas(); Panels.renderRight(); renderStrip(); requestRender(); loop();
  if (!LS.get('welcomed', false)) setTimeout(() => Tour.welcome(), 400);
  window.__stipple = { S, FX, eng, Exporter, Graph };
}
boot();
