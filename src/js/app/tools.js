// ===== Canvas tools: text, shapes, masks, adjustments, crop, compare, handles =====
const FONTS = ['Geist', 'Inter', 'Space Grotesk', 'Bricolage Grotesque', 'Syne', 'Anton', 'Bebas Neue', 'Playfair Display', 'Fraunces', 'Caveat', 'Pacifico', 'Orbitron', 'Space Mono', 'Press Start 2P', 'Noto Sans JP', 'Georgia'];
const SHAPES = ['circle', 'rect', 'triangle', 'star', 'hexagon', 'diamond', 'heart', 'ring', 'arrow', 'line'];
const SHAPE_ICONS = { circle: '<circle cx="12" cy="12" r="8"/>', rect: '<rect x="4" y="5" width="16" height="14" rx="2"/>', triangle: '<path d="M12 4l9 16H3z"/>', star: '<path d="M12 3l2.7 6 6.3.6-4.8 4.2 1.4 6.2L12 16.8 6.4 20l1.4-6.2L3 9.6 9.3 9z"/>', hexagon: '<path d="M12 3l8 4.5v9L12 21l-8-4.5v-9z"/>', diamond: '<path d="M12 3l9 9-9 9-9-9z"/>', heart: ICONS.heart, ring: '<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="4"/>', arrow: '<path d="M4 12h14M13 6l6 6-6 6"/>', line: '<path d="M4 18L20 6"/>' };
const ADJUST_DEFS = [['brightness', 'Brightness', 0, 200], ['contrast', 'Contrast', 0, 200], ['saturation', 'Saturation', 0, 200], ['hue', 'Hue', -180, 180], ['temperature', 'Temperature', -100, 100], ['tint', 'Tint', -100, 100], ['fade', 'Fade', 0, 100], ['sharpen', 'Sharpen', 0, 100], ['blur', 'Blur', 0, 100], ['glow', 'Glow', 0, 100], ['noise', 'Noise', 0, 100], ['grain', 'Grain', 0, 100], ['grayscale', 'Grayscale', 0, 100], ['sepia', 'Sepia', 0, 100], ['invert', 'Invert', 0, 100], ['vignette', 'Vignette', 0, 100]];

const Tools = {
  pre: document.createElement('canvas'), post: document.createElement('canvas'), layersDirty: true,
  init() {
    $('#textTool').onclick = () => this.open('text', true);
    $('#shapeTool').onclick = () => this.open('shape', true);
    $('#maskTool').onclick = () => this.open('mask', true);
    $('#adjustTool').onclick = () => this.open('adjust');
    $('#cropBtn').onclick = () => { S.ui.cropping = !S.ui.cropping; $('#cropBtn').classList.toggle('on', S.ui.cropping); if (S.ui.cropping) this.open('crop'); else this.open('stack'); };
    $('#compareBtn').onclick = () => this.toggleCompare();
    const wrap = $('#canvasWrap');
    wrap.addEventListener('pointermove', e => { const r = viewCanvas.getBoundingClientRect(); eng.mouse = [(e.clientX - r.left) / r.width * eng.width, (1 - (e.clientY - r.top) / r.height) * eng.height]; mouseActiveUntil = performance.now() + 1500; });
    wrap.addEventListener('pointerleave', () => { eng.mouse = [-1e5, -1e5]; requestRender(); });
    window.addEventListener('resize', () => layoutCanvas());
  },
  toggleCompare() { S.ui.compare = S.ui.compare > 0 ? -1 : 0.5; $('#compareBtn').classList.toggle('on', S.ui.compare > 0); this.layoutOverlay(); requestRender(); },
  open(kind, create) {
    if (kind !== 'crop' && S.ui.cropping) { S.ui.cropping = false; $('#cropBtn').classList.remove('on'); }
    if (kind === S.inspector && !create) kind = 'stack';
    S.inspector = kind;
    if (create && kind === 'text' && !S.layers.some(l => l.type === 'text' && l.id === S.selLayer)) this.addText();
    if (create && kind === 'shape' && !S.layers.some(l => l.type === 'shape' && l.id === S.selLayer)) this.addShape('circle');
    if (create && kind === 'mask' && !S.masks.length) this.addMask('ellipse');
    Panels.renderRight(); this.layoutOverlay();
  },
  addText() { const l = { id: uid('t'), type: 'text', text: 'Your headline', font: 'Geist', weight: '700', size: 12, color: '#ffffff', align: 'center', x: 0.5, y: 0.5, rotation: 0, opacity: 100, tracking: -2, lineHeight: 1.05, stroke: 0, strokeColor: '#000000', shadow: 0, under: false, upper: false }; S.layers.push(l); S.selLayer = l.id; this.layersDirty = true; commit(); requestRender(); },
  addShape(shape) { const l = { id: uid('s'), type: 'shape', shape, x: 0.5, y: 0.5, w: 0.3, h: 0.3, rotation: 0, color: '#febb22', opacity: 100, stroke: 0, strokeColor: '#ffffff', under: false }; S.layers.push(l); S.selLayer = l.id; this.layersDirty = true; commit(); requestRender(); },
  addMask(shape) { if (S.masks.length >= 8) return toast('Up to 8 masks.'); const m = { id: uid('m'), shape, x: 0.5, y: 0.5, w: 0.5, h: 0.5, rotation: 0, feather: 20, invert: false, radius: 20, hidden: false }; S.masks.push(m); S.selMask = m.id; commit(); requestRender(); },
  // --- draw layers into overlay canvases (pre = under effects, post = on top) ---
  syncLayers() {
    if (!this.layersDirty && this.pre.width === eng.width && this.pre.height === eng.height) return;
    this.layersDirty = false;
    const w = eng.width, h = eng.height;
    const anyPre = S.layers.some(l => l.under), anyPost = S.layers.some(l => !l.under);
    for (const [c, under, any] of [[this.pre, true, anyPre], [this.post, false, anyPost]]) {
      c.width = w; c.height = h; const x = c.getContext('2d'); x.clearRect(0, 0, w, h);
      if (any) S.layers.filter(l => !!l.under === under).forEach(l => drawLayer(x, l, w, h));
    }
    eng.setOverlay('pre', anyPre ? this.pre : null); eng.setOverlay('post', anyPost ? this.post : null);
  },
  // --- right-panel inspectors ---
  renderInspector(rp) {
    const tabs = el(`<div class="tooltabs">${[['stack', 'Effects'], ['text', 'Text'], ['shape', 'Shapes'], ['mask', 'Masks'], ['adjust', 'Adjust'], ['crop', 'Crop']].map(([k, n]) => `<button data-k="${k}" class="${S.inspector === k ? 'on' : ''}">${n}</button>`).join('')}</div>`);
    tabs.querySelectorAll('button').forEach(b => b.onclick = () => { if (b.dataset.k === 'crop') { S.ui.cropping = true; $('#cropBtn').classList.add('on'); } this.open(b.dataset.k, false); if (b.dataset.k === S.inspector) return; });
    rp.appendChild(tabs);
    const fn = { text: this.textPanel, shape: this.shapePanel, mask: this.maskPanel, adjust: this.adjustPanel, crop: this.cropPanel }[S.inspector];
    if (fn) fn.call(this, rp);
  },
  layerList(rp, type) {
    const items = S.layers.filter(l => l.type === type);
    const head = el(`<div class="sec-h"><span>${type === 'text' ? 'Text layers' : 'Shape layers'}</span><button class="btn sm">${icon('plus')} Add</button></div>`);
    head.querySelector('button').onclick = () => { type === 'text' ? this.addText() : this.addShape('rect'); Panels.renderRight(); this.layoutOverlay(); };
    rp.appendChild(head);
    items.forEach(l => { const r = el(`<div class="layeritem ${l.id === S.selLayer ? 'sel' : ''}"><span>${type === 'text' ? (l.text || 'Text').replace(/</g, '&lt;') : l.shape}</span><button class="iconbtn">${icon('trash')}</button></div>`); r.onclick = e => { if (e.target.closest('button')) { S.layers = S.layers.filter(x => x !== l); S.selLayer = null; this.layersDirty = true; commit(); requestRender(); } else S.selLayer = l.id; Panels.renderRight(); this.layoutOverlay(); }; rp.appendChild(r); });
    return items.find(l => l.id === S.selLayer);
  },
  propRows(rp, obj, defs, after) {
    defs.forEach(d => { const [key, label] = d; let c;
      if (Array.isArray(d[2])) c = { type: 'modes', label, options: d[2] };
      else if (d[2] === 'color') c = { type: 'color', label }; else if (d[2] === 'toggle') c = { type: 'toggle', label };
      else c = { type: 'range', label, min: d[2], max: d[3], step: d[4] || 1 };
      let val = obj[key]; if (c.type === 'modes') val = d[5] ? d[2].indexOf(obj[key]) : obj[key];
      rp.appendChild(controlRow(c, val, (v, final) => { obj[key] = c.type === 'modes' && d[5] ? d[2][v] : v; this.layersDirty = true; requestRender(); this.layoutOverlay(); if (final) commit(); if (after && final) after(); }));
    });
  },
  textPanel(rp) {
    const l = this.layerList(rp, 'text'); if (!l) return;
    const ta = el(`<textarea class="textarea"></textarea>`); ta.value = l.text; ta.oninput = () => { l.text = ta.value; this.layersDirty = true; requestRender(); this.layoutOverlay(); }; ta.onchange = () => commit(); rp.appendChild(ta);
    this.propRows(rp, l, [['font', 'Font', FONTS, 0, 0, true], ['weight', 'Weight', ['400', '500', '600', '700', '800', '900'], 0, 0, true], ['size', 'Size', 2, 40, 0.1], ['color', 'Colour', 'color'], ['align', 'Align', ['left', 'center', 'right'], 0, 0, true], ['tracking', 'Letter spacing', -10, 30, 0.5], ['lineHeight', 'Line height', 0.7, 2, 0.01], ['rotation', 'Rotation', -180, 180, 1], ['opacity', 'Opacity', 0, 100, 1], ['stroke', 'Stroke', 0, 10, 0.1], ['strokeColor', 'Stroke colour', 'color'], ['shadow', 'Drop shadow', 0, 40, 1], ['upper', 'Uppercase', 'toggle'], ['under', 'Apply effects to text', 'toggle']]);
    rp.appendChild(el(`<p class="subtle">Drag text on the canvas to move it. Turn on “Apply effects to text” to dither, halftone or glitch your type along with the image.</p>`));
  },
  shapePanel(rp) {
    const grid = el(`<div class="shapes">${SHAPES.map(s => `<button data-s="${s}" title="${s}"><svg viewBox="0 0 24 24" class="ico">${SHAPE_ICONS[s]}</svg></button>`).join('')}</div>`);
    grid.querySelectorAll('button').forEach(b => b.onclick = () => { const sel = S.layers.find(x => x.id === S.selLayer && x.type === 'shape'); if (sel) sel.shape = b.dataset.s; else this.addShape(b.dataset.s); this.layersDirty = true; commit(); requestRender(); Panels.renderRight(); this.layoutOverlay(); });
    rp.appendChild(el('<div class="sec-h"><span>Add a shape</span></div>')); rp.appendChild(grid);
    const l = this.layerList(rp, 'shape'); if (!l) return;
    this.propRows(rp, l, [['color', 'Fill', 'color'], ['opacity', 'Opacity', 0, 100, 1], ['rotation', 'Rotation', -180, 180, 1], ['stroke', 'Outline', 0, 20, 0.5], ['strokeColor', 'Outline colour', 'color'], ['under', 'Apply effects to shape', 'toggle']]);
  },
  maskPanel(rp) {
    const head = el(`<div class="sec-h"><span>Masks <span class="n">${S.masks.length}/8</span></span><span style="display:flex;gap:4px"><button class="btn sm" data-s="ellipse">+ Ellipse</button><button class="btn sm" data-s="rect">+ Rect</button></span></div>`);
    head.querySelectorAll('button').forEach(b => b.onclick = () => { this.addMask(b.dataset.s); Panels.renderRight(); this.layoutOverlay(); });
    rp.appendChild(head);
    rp.appendChild(el(`<p class="subtle" style="margin-top:-4px">Effects only show inside your masks (or outside, if inverted). Drag on the canvas to move, use the corner to resize.</p>`));
    S.masks.forEach((m, i) => { const r = el(`<div class="layeritem ${m.id === S.selMask ? 'sel' : ''}"><span>${m.shape === 'rect' ? 'Rectangle' : 'Ellipse'} ${i + 1}${m.invert ? ' · inverted' : ''}</span><button class="iconbtn" data-a="vis">${icon(m.hidden ? 'eyeOff' : 'eye')}</button><button class="iconbtn" data-a="del">${icon('trash')}</button></div>`);
      r.onclick = e => { const a = e.target.closest('button')?.dataset.a; if (a === 'del') { S.masks = S.masks.filter(x => x !== m); commit(); } else if (a === 'vis') { m.hidden = !m.hidden; commit(); } else S.selMask = m.id; requestRender(); Panels.renderRight(); this.layoutOverlay(); }; rp.appendChild(r); });
    const m = S.masks.find(x => x.id === S.selMask); if (!m) return;
    this.propRows(rp, m, [['shape', 'Shape', ['ellipse', 'rect'], 0, 0, true], ['feather', 'Feather', 0, 100, 1], ['radius', 'Corner radius', 0, 100, 1], ['rotation', 'Rotation', -180, 180, 1], ['invert', 'Invert', 'toggle']]);
  },
  adjustPanel(rp) {
    const head = el(`<div class="sec-h"><span>Adjustments</span><button class="btn sm ghost">${icon('reset')} Reset</button></div>`);
    head.querySelector('button').onclick = () => { S.adjust = { ...DEFAULT_ADJUST }; commit(); requestRender(); Panels.renderRight(); };
    rp.appendChild(head);
    rp.appendChild(el(`<p class="subtle" style="margin-top:-4px">Global finishing applied after the whole effect stack.</p>`));
    ADJUST_DEFS.forEach(([k, label, min, max]) => rp.appendChild(controlRow({ type: 'range', label, min, max, step: 1 }, S.adjust[k], (v, f) => { S.adjust[k] = v; requestRender(); if (f) commit(); })));
  },
  cropPanel(rp) {
    rp.appendChild(el(`<div class="sec-h"><span>Crop &amp; placement</span></div>`));
    const grid = el(`<div class="shapes" style="grid-template-columns:repeat(5,1fr)">${Object.keys(ASPECTS).map(a => `<button data-a="${a}" class="${S.crop.aspect === a ? 'on' : ''}" style="aspect-ratio:auto;height:34px;font-size:11px">${a === 'original' ? 'Orig' : a}</button>`).join('')}</div>`);
    grid.querySelectorAll('button').forEach(b => b.onclick = () => { S.crop.aspect = b.dataset.a; commit(); layoutCanvas(); requestRender(); Panels.renderRight(); });
    rp.appendChild(grid);
    rp.appendChild(controlRow({ type: 'range', label: 'Zoom', min: 1, max: 4, step: 0.01 }, S.crop.zoom, (v, f) => { S.crop.zoom = v; layoutCanvas(); requestRender(); if (f) commit(); }));
    rp.appendChild(controlRow({ type: 'range', label: 'Position X', min: 0, max: 1, step: 0.005 }, S.crop.x, (v, f) => { S.crop.x = v; requestRender(); if (f) commit(); }));
    rp.appendChild(controlRow({ type: 'range', label: 'Position Y', min: 0, max: 1, step: 0.005 }, S.crop.y, (v, f) => { S.crop.y = v; requestRender(); if (f) commit(); }));
    const b = el(`<button class="btn block" style="margin-top:6px">${icon('reset')} Reset crop</button>`); b.onclick = () => { S.crop = { aspect: 'original', zoom: 1, x: 0.5, y: 0.5 }; commit(); layoutCanvas(); requestRender(); Panels.renderRight(); }; rp.appendChild(b);
    rp.appendChild(el(`<p class="subtle">Tip: while Crop is on, drag the picture to reposition it and scroll to zoom.</p>`));
  },
  // --- on-canvas overlay: handles, boxes, compare ---
  layoutOverlay() {
    const ov = $('#overlay'); ov.innerHTML = ''; const W = ov.clientWidth, H = ov.clientHeight; if (!W) return;
    if (S.ui.compare > 0) { const bar = el(`<div class="compare-bar" style="left:${S.ui.compare * 100}%"></div>`); dragOn(bar, (dx, dy, e) => { const r = ov.getBoundingClientRect(); S.ui.compare = clamp((e.clientX - r.left) / r.width, 0.01, 0.99); bar.style.left = S.ui.compare * 100 + '%'; requestRender(); }); ov.appendChild(bar); }
    if (S.ui.cropping) { const pan = el(`<div class="box" style="left:0;top:0;right:0;bottom:0;border:0;cursor:grab"></div>`); dragOn(pan, (dx, dy) => { const g = geometry(); S.crop.x = clamp(S.crop.x - dx / W * g.crop[2], 0, 1); S.crop.y = clamp(S.crop.y - dy / H * g.crop[3], 0, 1); requestRender(); }, () => commit()); pan.onwheel = e => { e.preventDefault(); S.crop.zoom = clamp(S.crop.zoom * (e.deltaY > 0 ? 0.95 : 1.05), 1, 4); layoutCanvas(); requestRender(); commit(false); }; ov.appendChild(pan); return; }
    if (S.inspector === 'text' || S.inspector === 'shape') S.layers.filter(l => l.type === S.inspector).forEach(l => ov.appendChild(this.layerBox(l, W, H)));
    if (S.inspector === 'mask') S.masks.forEach(m => ov.appendChild(this.maskBox(m, W, H)));
    if (S.inspector === 'stack') { const it = selectedItem(); const fx = it && FX.byId[it.fxId]; if (fx?.handles) fx.handles.forEach(([kx, ky, label]) => {
      if (fx.id === 'xray-scan') { const n = +(kx.slice(1)); if (n > Math.round(it.controls.windows)) return; }
      const hd = el(`<div class="hnd" data-l="${label}" style="left:${it.controls[kx] * 100}%;top:${it.controls[ky] * 100}%"></div>`);
      dragOn(hd, (dx, dy, e) => { const r = ov.getBoundingClientRect(); it.controls[kx] = +clamp((e.clientX - r.left) / r.width, 0, 1).toFixed(3); it.controls[ky] = +clamp((e.clientY - r.top) / r.height, 0, 1).toFixed(3); hd.style.left = it.controls[kx] * 100 + '%'; hd.style.top = it.controls[ky] * 100 + '%'; requestRender(); }, () => { commit(); Panels.renderRight(); });
      ov.appendChild(hd); }); }
  },
  layerBox(l, W, H) {
    const m = measureLayer(l, W, H);
    const b = el(`<div class="box ${l.id === S.selLayer ? 'sel' : ''}" style="left:${m.x}px;top:${m.y}px;width:${m.w}px;height:${m.h}px;transform:rotate(${l.rotation}deg)"><div class="rs"></div><div class="rt"></div></div>`);
    dragOn(b, (dx, dy) => { l.x += dx / W; l.y += dy / H; const mm = measureLayer(l, W, H); b.style.left = mm.x + 'px'; b.style.top = mm.y + 'px'; this.layersDirty = true; requestRender(); }, () => commit(), () => { S.selLayer = l.id; Panels.renderRight(); });
    dragOn(b.querySelector('.rs'), (dx, dy) => { if (l.type === 'text') l.size = clamp(l.size + dy / H * 60, 1, 60); else { l.w = clamp(l.w + dx / W * 2, 0.02, 3); l.h = clamp(l.h + dy / H * 2, 0.02, 3); } this.layersDirty = true; requestRender(); const mm = measureLayer(l, W, H); Object.assign(b.style, { left: mm.x + 'px', top: mm.y + 'px', width: mm.w + 'px', height: mm.h + 'px' }); }, () => { commit(); Panels.renderRight(); });
    dragOn(b.querySelector('.rt'), (dx, dy, e) => { const r = b.getBoundingClientRect(); const cx = r.left + r.width / 2, cy = r.top + r.height / 2; l.rotation = Math.round(Math.atan2(e.clientY - cy, e.clientX - cx) * 180 / Math.PI + 90); b.style.transform = `rotate(${l.rotation}deg)`; this.layersDirty = true; requestRender(); }, () => { commit(); Panels.renderRight(); });
    return b;
  },
  maskBox(m, W, H) {
    const pos = () => ({ left: (m.x - m.w / 2) * W + 'px', top: (m.y - m.h / 2) * H + 'px', width: m.w * W + 'px', height: m.h * H + 'px', transform: `rotate(${m.rotation}deg)` });
    const b = el(`<div class="box ${m.shape === 'ellipse' ? 'ellipse' : ''} ${m.id === S.selMask ? 'sel' : ''}"><div class="rs"></div></div>`); Object.assign(b.style, pos());
    dragOn(b, (dx, dy) => { m.x += dx / W; m.y += dy / H; Object.assign(b.style, pos()); requestRender(); }, () => commit(), () => { S.selMask = m.id; Panels.renderRight(); });
    dragOn(b.querySelector('.rs'), (dx, dy) => { m.w = clamp(m.w + dx / W * 2, 0.02, 3); m.h = clamp(m.h + dy / H * 2, 0.02, 3); Object.assign(b.style, pos()); requestRender(); }, () => commit());
    return b;
  },
};
function dragOn(node, move, end, start) {
  node.addEventListener('pointerdown', e => {
    if (e.button !== 0) return; e.stopPropagation(); e.preventDefault(); node.setPointerCapture(e.pointerId); start && start();
    let lx = e.clientX, ly = e.clientY;
    const mv = ev => { move(ev.clientX - lx, ev.clientY - ly, ev); lx = ev.clientX; ly = ev.clientY; };
    const up = () => { node.removeEventListener('pointermove', mv); node.removeEventListener('pointerup', up); end && end(); };
    node.addEventListener('pointermove', mv); node.addEventListener('pointerup', up);
  });
}
// Layer geometry in canvas px. Text size is % of frame height.
function textFont(l, H) { return `${l.weight} ${Math.round(l.size / 100 * H)}px "${l.font}", Geist, Inter, sans-serif`; }
function measureLayer(l, W, H) {
  if (l.type === 'shape') return { x: (l.x - l.w / 2) * W, y: (l.y - l.h * W / H / 2) * H, w: l.w * W, h: l.h * W };
  const c = Tools._m || (Tools._m = document.createElement('canvas').getContext('2d'));
  c.font = textFont(l, H); if ('letterSpacing' in c) c.letterSpacing = (l.tracking / 100 * l.size / 100 * H) + 'px';
  const lines = (l.upper ? l.text.toUpperCase() : l.text).split('\n'); const lh = l.size / 100 * H * l.lineHeight;
  const w = Math.max(10, ...lines.map(s => c.measureText(s).width)); const h = lh * lines.length;
  return { x: l.x * W - w / 2 - 6, y: l.y * H - h / 2 - 4, w: w + 12, h: h + 8 };
}
function drawLayer(x, l, W, H) {
  x.save(); x.globalAlpha = (l.opacity ?? 100) / 100;
  if (l.type === 'text') {
    x.translate(l.x * W, l.y * H); x.rotate(l.rotation * Math.PI / 180);
    x.font = textFont(l, H); if ('letterSpacing' in x) x.letterSpacing = (l.tracking / 100 * l.size / 100 * H) + 'px';
    x.textAlign = l.align; x.textBaseline = 'middle';
    const lines = (l.upper ? l.text.toUpperCase() : l.text).split('\n'); const lh = l.size / 100 * H * l.lineHeight;
    const w = Math.max(...lines.map(s => x.measureText(s).width)); const ax = l.align === 'left' ? -w / 2 : l.align === 'right' ? w / 2 : 0;
    if (l.shadow) { x.shadowColor = 'rgba(0,0,0,.55)'; x.shadowBlur = l.shadow * H / 500; x.shadowOffsetY = l.shadow * H / 1500; }
    lines.forEach((s, i) => { const y = (i - (lines.length - 1) / 2) * lh; if (l.stroke) { x.lineWidth = l.stroke * H / 500; x.strokeStyle = l.strokeColor; x.lineJoin = 'round'; x.strokeText(s, ax, y); } x.fillStyle = l.color; x.fillText(s, ax, y); });
  } else {
    const w = l.w * W, h = l.h * W; x.translate(l.x * W, l.y * H); x.rotate(l.rotation * Math.PI / 180);
    x.fillStyle = l.color; x.strokeStyle = l.strokeColor; x.lineWidth = l.stroke * H / 500;
    const p = new Path2D(); const r = Math.min(w, h) / 2;
    switch (l.shape) {
      case 'circle': p.ellipse(0, 0, w / 2, h / 2, 0, 0, 7); break;
      case 'rect': p.roundRect(-w / 2, -h / 2, w, h, Math.min(w, h) * 0.08); break;
      case 'triangle': p.moveTo(0, -h / 2); p.lineTo(w / 2, h / 2); p.lineTo(-w / 2, h / 2); p.closePath(); break;
      case 'diamond': p.moveTo(0, -h / 2); p.lineTo(w / 2, 0); p.lineTo(0, h / 2); p.lineTo(-w / 2, 0); p.closePath(); break;
      case 'hexagon': for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3 - Math.PI / 2; i ? p.lineTo(Math.cos(a) * w / 2, Math.sin(a) * h / 2) : p.moveTo(Math.cos(a) * w / 2, Math.sin(a) * h / 2); } p.closePath(); break;
      case 'star': for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5 - Math.PI / 2, rr = i % 2 ? 0.45 : 1; const px = Math.cos(a) * w / 2 * rr, py = Math.sin(a) * h / 2 * rr; i ? p.lineTo(px, py) : p.moveTo(px, py); } p.closePath(); break;
      case 'heart': p.moveTo(0, h * 0.35); p.bezierCurveTo(-w * 0.6, -h * 0.05, -w * 0.3, -h * 0.55, 0, -h * 0.2); p.bezierCurveTo(w * 0.3, -h * 0.55, w * 0.6, -h * 0.05, 0, h * 0.35); break;
      case 'ring': p.ellipse(0, 0, w / 2, h / 2, 0, 0, 7); p.ellipse(0, 0, w / 4, h / 4, 0, 0, 7, true); break;
      case 'arrow': p.moveTo(-w / 2, -h * 0.12); p.lineTo(w * 0.15, -h * 0.12); p.lineTo(w * 0.15, -h / 2); p.lineTo(w / 2, 0); p.lineTo(w * 0.15, h / 2); p.lineTo(w * 0.15, h * 0.12); p.lineTo(-w / 2, h * 0.12); p.closePath(); break;
      case 'line': p.rect(-w / 2, -Math.max(2, h * 0.04), w, Math.max(4, h * 0.08)); break;
    }
    x.fill(p, 'evenodd'); if (l.stroke) x.stroke(p);
  }
  x.restore();
}

// ===== Bottom strip, add menu, backgrounds library =====
const SAMPLE_IMGS = (typeof SAMPLES !== 'undefined' ? SAMPLES : []);
function renderStrip() {
  const s = $('#strip'); s.innerHTML = '';
  Library.uploads.slice(0, 6).forEach(u => { const t = el(`<button class="th" title="${u.name}">${u.type.startsWith('video') ? `<span class="pl">${icon('play', 14)}</span>` : `<img src="${u.url}">`}</button>`); t.onclick = async () => { const r = await fetch(u.url); const b = await r.blob(); loadFile(new File([b], u.name, { type: u.type })); }; s.appendChild(t); });
  SAMPLE_IMGS.forEach((smp, i) => { const t = el(`<button class="th ${S.src?.sample === i ? 'on' : ''}" title="${smp.name}"><img src="${smp.src}"></button>`); t.onclick = () => useSample(i); s.appendChild(t); });
  BG_KINDS.forEach((b, i) => { const seed = 3 + i * 11; const t = el(`<button class="th ${S.src?.gen && S.src.gen.kind === b.k && S.src.gen.seed === seed ? 'on' : ''}" title="${b.name}${b.anim ? ' (animated)' : ''}"></button>`); t.appendChild(bgThumb(b.k, seed)); if (b.anim) t.appendChild(el(`<span class="pl">${icon('play', 12)}</span>`)); t.onclick = () => { setSourceGen(b.k, seed); commit(); }; s.appendChild(t); });
}
async function useSample(i) { const img = await loadImageURL(SAMPLE_IMGS[i].src); setSourceImage(img, { name: SAMPLE_IMGS[i].name, sample: i }); renderStrip(); commit(); }
const bgThumbCache = new Map();
function bgThumb(kind, seed, w = 120, h = 80) {
  const key = kind + ':' + seed; const c = document.createElement('canvas'); c.width = w; c.height = h;
  let src = bgThumbCache.get(key);
  if (!src) { const prevO = genEng.timeOverride; genEng.resize(240, 160); genEng.timeOverride = 3.0; genEng.generate(GEN_FS, bgUniforms(kind, seed)); src = document.createElement('canvas'); src.width = 240; src.height = 160; src.getContext('2d').drawImage(genEng.canvas, 0, 0); bgThumbCache.set(key, src); genEng.timeOverride = prevO; if (S.src?.kind === 'gen') { genEng.resize(1600, 1000); } }
  c.getContext('2d').drawImage(src, 0, 0, w, h); return c;
}
function shuffleBackground() {
  if (Math.random() < 0.4 && SAMPLE_IMGS.length) return useSample(Math.floor(Math.random() * SAMPLE_IMGS.length));
  const b = BG_KINDS[Math.floor(Math.random() * BG_KINDS.length)]; setSourceGen(b.k, Math.floor(Math.random() * 900) + 1); renderStrip(); commit();
}
function openAddMenu(anchor) {
  const r = anchor.getBoundingClientRect();
  const m = el(`<div class="popmenu" style="left:${r.left}px;top:${r.top - 140}px"><button class="mi" data-a="file">${icon('image')}<span><b>Photo or video</b><small>Images, or videos up to 60s</small></span><kbd>⌘O</kbd></button><button class="mi" data-a="bg">${icon('sparkle')}<span><b>Background</b><small>Browse generated backgrounds</small></span></button><button class="mi" data-a="paste">${icon('copy')}<span><b>Paste image</b><small>From your clipboard</small></span><kbd>⌘V</kbd></button></div>`);
  document.body.appendChild(m);
  m.onclick = async e => { const a = e.target.closest('[data-a]')?.dataset.a; m.remove(); if (a === 'file') $('#fileIn').click(); if (a === 'bg') openBackgrounds(); if (a === 'paste') pasteFromClipboard(); };
  setTimeout(() => document.addEventListener('click', ev => { if (!m.contains(ev.target)) m.remove(); }, { once: true }));
}
async function pasteFromClipboard() { try { const items = await navigator.clipboard.read(); for (const it of items) for (const t of it.types) if (t.startsWith('image/')) { const b = await it.getType(t); return loadFile(new File([b], 'pasted.png', { type: t })); } toast('No image on the clipboard.'); } catch { toast('Press ⌘V / Ctrl+V to paste an image.'); } }
function openBackgrounds(onPick) {
  let cat = 'all';
  const bg = el(`<div class="modal-bg"><div class="modal"><div class="modal-h"><h3>Backgrounds</h3><button class="iconbtn x">${icon('x')}</button></div><div class="bglib"><div class="cats"></div><div class="grid"></div><div style="text-align:center;margin-top:14px"><button class="btn" id="moreBg">${icon('shuffle')} Generate more</button></div></div></div></div>`);
  document.body.appendChild(bg);
  const close = () => bg.remove(); bg.querySelector('.x').onclick = close; bg.onclick = e => { if (e.target === bg) close(); };
  let page = 0;
  const pick = (fn) => { close(); fn(); commit(); };
  const draw = () => {
    const cats = bg.querySelector('.cats'); cats.innerHTML = '';
    [['all', 'All'], ['photos', 'Photos'], ...BG_KINDS.map(b => [b.id, b.name])].forEach(([id, n]) => { const c = el(`<button class="chip ${cat === id ? 'on' : ''}">${n}</button>`); c.onclick = () => { cat = id; page = 0; draw(); }; cats.appendChild(c); });
    const g = bg.querySelector('.grid'); g.innerHTML = '';
    if (cat === 'all' || cat === 'photos') SAMPLE_IMGS.forEach((s, i) => { const it = el(`<button class="it"><img src="${s.src}"><span class="tag">PHOTO</span></button>`); it.onclick = () => pick(() => onPick ? onPick({ sample: i }) : useSample(i)); g.appendChild(it); });
    const kinds = cat === 'all' ? BG_KINDS : BG_KINDS.filter(b => b.id === cat);
    const per = cat === 'all' ? 3 : 18;
    kinds.forEach(b => { for (let j = 0; j < per * (page + 1); j++) { const seed = 1 + j * 7 + b.k * 101; const it = el(`<button class="it"><span class="tag">${b.name.toUpperCase()}${b.anim ? ' · LIVE' : ''}</span></button>`); it.prepend(bgThumb(b.k, seed, 200, 150)); it.onclick = () => pick(() => onPick ? onPick({ gen: { kind: b.k, seed } }) : setSourceGen(b.k, seed)); g.appendChild(it); } });
  };
  bg.querySelector('#moreBg').onclick = () => { page++; draw(); };
  draw();
}
