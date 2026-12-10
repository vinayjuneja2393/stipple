// ===== Stipple core: state, engines, source, render loop =====
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const el = (html) => { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstElementChild; };
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
let _uid = 1; const uid = (p = 'i') => p + (_uid++).toString(36) + Math.random().toString(36).slice(2, 6);
const LS = { get(k, d) { try { const v = localStorage.getItem('stipple:' + k); return v == null ? d : JSON.parse(v); } catch { return d; } }, set(k, v) { try { localStorage.setItem('stipple:' + k, JSON.stringify(v)); } catch {} } };
const fmtTime = s => { s = Math.max(0, s || 0); return Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0'); };
function toast(msg, ms = 2200) { const t = el(`<div class="toast">${msg}</div>`); document.body.appendChild(t); setTimeout(() => t.remove(), ms); }
const MAX_STACK = 5;
const DEFAULT_ADJUST = { brightness: 100, contrast: 100, saturation: 100, hue: 0, temperature: 0, tint: 0, grayscale: 0, sepia: 0, invert: 0, fade: 0, sharpen: 0, blur: 0, glow: 0, noise: 0, grain: 0, vignette: 0 };

const S = {
  tab: 'stack', addMode: 'stack', selected: null, inspector: 'stack',
  stack: [], adjust: { ...DEFAULT_ADJUST }, layers: [], masks: [], selLayer: null, selMask: null,
  crop: { aspect: 'original', zoom: 1, x: 0.5, y: 0.5 },
  src: null, favorites: new Set(LS.get('favorites', [])), recent: LS.get('recent', []),
  ui: { cat: 'All', search: '', panel: LS.get('panel', 'normal'), theme: LS.get('theme', 'dark'), clean: false, compare: -1, cropping: false },
  project: { id: null, name: 'Untitled project' },
  graph: null, playback: { speed: 1, muted: true },
};
FX.list.forEach(f => { const code = (f.fs || '') + (f.passes || []).join('') + (f.splat ? f.splat.vs + f.splat.fs : ''); f.usesTime = /u_time/.test(code); f.usesMouse = /u_mouse/.test(code); f.usesClock = /u_clock/.test(code); });

// ---------- Engines ----------
const viewCanvas = $('#view');
const eng = new Engine(viewCanvas, { preserve: true });
const thumbEng = new Engine(document.createElement('canvas'), { preserve: true }); thumbEng.resize(192, 128); thumbEng.timeOverride = 1.2;
const genEng = new Engine(document.createElement('canvas'), { preserve: true });
const thumbSrc = document.createElement('canvas'); thumbSrc.width = 240; thumbSrc.height = 160;
let srcVersion = 0;

// ---------- Source ----------
function updateThumbSource(drawable, w, h) {
  const x = thumbSrc.getContext('2d'); const tw = thumbSrc.width, th = thumbSrc.height; const k = Math.max(tw / w, th / h);
  x.fillStyle = '#000'; x.fillRect(0, 0, tw, th); x.drawImage(drawable, (tw - w * k) / 2, (th - h * k) / 2, w * k, h * k);
  thumbEng.uploadSource(thumbSrc); srcVersion++; Thumbs.invalidate();
}
function setSourceImage(img, meta = {}) {
  stopVideo();
  S.src = { kind: 'image', el: img, w: img.naturalWidth || img.width, h: img.naturalHeight || img.height, ...meta };
  eng.uploadSource(img); updateThumbSource(img, S.src.w, S.src.h);
  afterSourceChange();
}
function setSourceVideo(video, meta = {}) {
  stopVideo();
  S.src = { kind: 'video', el: video, w: video.videoWidth, h: video.videoHeight, ...meta };
  video.loop = true; video.muted = S.playback.muted; video.playbackRate = S.playback.speed; video.playsInline = true;
  video.play().catch(() => {});
  eng.uploadSource(video); updateThumbSource(video, S.src.w, S.src.h);
  const grab = () => setTimeout(() => { if (S.src && S.src.el === video) updateThumbSource(video, S.src.w, S.src.h); }, 350);
  video.addEventListener('playing', grab, { once: true }); video.addEventListener('seeked', grab, { once: true });
  afterSourceChange();
}
function setSourceGen(kind, seed, meta = {}) {
  stopVideo();
  const k = BG_KINDS.find(b => b.k === kind) || BG_KINDS[0];
  genEng.resize(1600, 1000); genEng.timeOverride = k.anim ? null : 3.0;
  genEng.generate(GEN_FS, bgUniforms(kind, seed));
  S.src = { kind: 'gen', el: genEng.canvas, w: 1600, h: 1000, gen: { kind, seed, anim: !!k.anim }, name: k.name + ' ' + seed, ...meta };
  eng.uploadSource(genEng.canvas); updateThumbSource(genEng.canvas, 1600, 1000);
  afterSourceChange();
}
function stopVideo() { if (S.src && S.src.kind === 'video') { try { S.src.el.pause(); } catch {} } }
function afterSourceChange() {
  $('#vidbar').classList.toggle('hidden', !(S.src.kind === 'video' || S.src.gen?.anim || anyMotion()));
  renderStrip(); requestRender(); Graph.onSource && Graph.onSource();
}
function loadImageURL(url) { return new Promise((res, rej) => { const i = new Image(); i.crossOrigin = 'anonymous'; i.onload = () => res(i); i.onerror = rej; i.src = url; }); }
async function loadFile(file) {
  if (!file) return;
  const url = URL.createObjectURL(file);
  if (file.type.startsWith('video/')) {
    const v = document.createElement('video'); v.src = url; v.muted = true; v.playsInline = true; v.crossOrigin = 'anonymous';
    await new Promise((res, rej) => { v.onloadeddata = res; v.onerror = rej; });
    setSourceVideo(v, { name: file.name, file });
  } else {
    const img = await loadImageURL(url); setSourceImage(img, { name: file.name, file });
  }
  Library.addUpload(file, url);
  commit();
}

// ---------- Output geometry ----------
const ASPECTS = { original: null, '1:1': 1, '4:5': 0.8, '3:4': 0.75, '2:3': 2 / 3, '9:16': 9 / 16, '16:9': 16 / 9, '3:2': 1.5, '4:3': 4 / 3, '21:9': 21 / 9 };
function geometry(longSide) {
  const sw = S.src ? S.src.w : 1280, sh = S.src ? S.src.h : 720, sa = sw / sh;
  const fa = ASPECTS[S.crop.aspect] || sa;
  let cw = 1, ch = 1; if (fa > sa) ch = sa / fa; else cw = fa / sa;
  const z = Math.max(1, S.crop.zoom); cw /= z; ch /= z;
  const cx = clamp(S.crop.x, cw / 2, 1 - cw / 2), cy = clamp(S.crop.y, ch / 2, 1 - ch / 2);
  const crop = [cx - cw / 2, 1 - cy - ch / 2, cw, ch];
  const natW = sw * cw, natH = sh * ch;
  const L = longSide || Math.max(natW, natH);
  const k = L / Math.max(natW, natH);
  return { w: Math.round(natW * k), h: Math.round(natH * k), crop, aspect: natW / natH, natW, natH };
}
function previewLong() {
  const vp = $('#viewport'); const r = vp.getBoundingClientRect(); const g = geometry();
  const fit = Math.min((r.width - 28) / g.aspect, r.height - 28);
  const px = Math.max(fit * g.aspect, fit) * Math.min(2, window.devicePixelRatio || 1);
  return Math.round(clamp(Math.min(px, Math.max(g.natW, g.natH)), 240, LS.get('previewMax', 1800)));
}
function layoutCanvas() {
  const vp = $('#viewport'); const r = vp.getBoundingClientRect(); const g = geometry();
  const maxW = r.width - 28, maxH = r.height - 28; let w = maxW, h = w / g.aspect; if (h > maxH) { h = maxH; w = h * g.aspect; }
  const wrap = $('#canvasWrap'); wrap.style.width = Math.round(w) + 'px'; wrap.style.height = Math.round(h) + 'px';
  const pg = geometry(previewLong()); eng.resize(pg.w, pg.h);
  Tools.layoutOverlay();
}

// ---------- Stack helpers ----------
function newItem(fxId, controls) { const fx = FX.byId[fxId]; return { uid: uid(), fxId, controls: { ...fx.defaults, ...(controls || {}) }, visible: true, motion: { enabled: false, preset: fx.motion ? fx.motion.def : 'breathe', speed: 1, intensity: 1 } }; }
function anyMotion() { return S.stack.some(i => i.visible && i.motion.enabled && FX.byId[i.fxId].motion); }
function addEffect(fxId, opts = {}) {
  if (S.addMode === 'single' && !opts.force) S.stack = [];
  if (S.stack.length >= MAX_STACK) { toast(`Stack is full — up to ${MAX_STACK} effects. Remove one first.`); return; }
  const it = newItem(fxId, opts.controls); S.stack.push(it); S.selected = it.uid; S.inspector = 'stack';
  S.recent = [fxId, ...S.recent.filter(x => x !== fxId)].slice(0, 12); LS.set('recent', S.recent);
  commit(); Panels.renderRight(); Library.markActive(); requestRender();
  $('#vidbar').classList.toggle('hidden', !(S.src?.kind === 'video' || S.src?.gen?.anim || anyMotion()));
}
function selectedItem() { return S.stack.find(i => i.uid === S.selected); }
function removeItem(u) { S.stack = S.stack.filter(i => i.uid !== u); if (S.selected === u) S.selected = S.stack.at(-1)?.uid || null; commit(); Panels.renderRight(); Library.markActive(); requestRender(); }
function toggleFav(fxId) { S.favorites.has(fxId) ? S.favorites.delete(fxId) : S.favorites.add(fxId); LS.set('favorites', [...S.favorites]); Library.render(); Panels.renderRight(); }

// ---------- History ----------
const History = { undo: [], redo: [], timer: null, last: null };
function snapshot() { return JSON.stringify({ stack: S.stack.map(({ _mstate, ...r }) => r), adjust: S.adjust, layers: S.layers, masks: S.masks, crop: S.crop, addMode: S.addMode, graph: S.graph }); }
function commit(immediate) {
  clearTimeout(History.timer);
  const go = () => { const s = snapshot(); if (s === History.last) return; if (History.last) History.undo.push(History.last); History.last = s; History.redo = []; if (History.undo.length > 80) History.undo.shift(); autosave(); };
  if (immediate === false) History.timer = setTimeout(go, 350); else go();
}
function restore(s) {
  const o = JSON.parse(s); S.stack = (o.stack || []).filter(i => FX.byId[i.fxId]); S.adjust = o.adjust; S.layers = o.layers; S.masks = o.masks; S.crop = o.crop; S.addMode = o.addMode; S.graph = o.graph;
  if (!S.stack.find(i => i.uid === S.selected)) S.selected = S.stack.at(-1)?.uid || null;
  Tools.layersDirty = true; layoutCanvas(); Panels.renderRight(); Library.markActive(); Graph.render && S.tab === 'graph' && Graph.render(); requestRender();
}
function undo() { if (!History.undo.length) return; History.redo.push(History.last); History.last = History.undo.pop(); restore(History.last); }
function redo() { if (!History.redo.length) return; History.undo.push(History.last); History.last = History.redo.pop(); restore(History.last); }
let autosaveT; function autosave() { clearTimeout(autosaveT); autosaveT = setTimeout(() => { try { LS.set('session', JSON.parse(snapshot())); } catch {} }, 600); }

// ---------- Render loop ----------
let needsRender = true, lastFrame = performance.now(), mouseActiveUntil = 0;
const requestRender = () => { needsRender = true; };
function liveStack(dt, loopSeconds, absT) {
  return S.stack.filter(i => i.visible && FX.byId[i.fxId]).map(i => { const fx = FX.byId[i.fxId]; const m = evalMotion(fx, i, dt, loopSeconds, absT); return { fx, controls: m.controls, clock: m.clock }; });
}
function isAnimating() {
  if (S.src && (S.src.kind === 'video' && !S.src.el.paused)) return true;
  if (S.src?.gen?.anim) return true;
  return S.stack.some(i => { if (!i.visible) return false; const fx = FX.byId[i.fxId]; return (i.motion.enabled && fx.motion) || fx.usesTime || fx.history || (fx.usesMouse && performance.now() < mouseActiveUntil); });
}
function compOpts() { return { adjust: S.adjust, masks: S.masks, compare: S.ui.compare, crop: geometry().crop }; }
function renderFrame() {
  const now = performance.now(); const dt = S.paused ? 0 : Math.min(0.1, (now - lastFrame) / 1000); lastFrame = now;
  if (S.src?.gen?.anim) { genEng.timeOverride = null; genEng.generate(GEN_FS, bgUniforms(S.src.gen.kind, S.src.gen.seed)); eng.uploadSource(genEng.canvas); }
  else if (S.src?.kind === 'video' && S.src.el.readyState >= 2) eng.uploadSource(S.src.el);
  Tools.syncLayers();
  if (S.tab === 'graph') Graph.renderEngine(dt); else eng.render(liveStack(dt), compOpts());
}
function loop() {
  requestAnimationFrame(loop);
  if (!needsRender && !isAnimating()) return;
  needsRender = false; renderFrame();
  if (S.src?.kind === 'video') VideoBar.tick();
}

// ---------- Video bar ----------
const VideoBar = {
  tick() { const v = S.src.el; if (!v.duration) return; $('#tCur').textContent = fmtTime(v.currentTime); $('#tDur').textContent = fmtTime(v.duration); if (!this.drag) $('#scrub').value = Math.round(v.currentTime / v.duration * 1000); $('#playBtn').innerHTML = icon(v.paused ? 'play' : 'pause'); },
  init() {
    $('#playBtn').onclick = () => this.toggle();
    $('#scrub').oninput = e => { this.drag = true; if (S.src?.kind === 'video') { S.src.el.currentTime = e.target.value / 1000 * S.src.el.duration; requestRender(); } };
    $('#scrub').onchange = () => { this.drag = false; };
    $('#speedSel').onchange = e => { S.playback.speed = +e.target.value; if (S.src?.kind === 'video') S.src.el.playbackRate = S.playback.speed; };
    $('#muteBtn').onclick = () => { S.playback.muted = !S.playback.muted; if (S.src?.kind === 'video') S.src.el.muted = S.playback.muted; $('#muteBtn').innerHTML = icon(S.playback.muted ? 'mute' : 'vol'); };
  },
  toggle() { if (S.src?.kind === 'video') { const v = S.src.el; v.paused ? v.play() : v.pause(); this.tick(); } else { S.paused = !S.paused; eng.timeOverride = S.paused ? eng.time : null; $('#playBtn').innerHTML = icon(S.paused ? 'play' : 'pause'); requestRender(); } },
};
