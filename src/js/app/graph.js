// ===== Graph view: node editor that renders through Engine.renderGraph =====
const BLEND_MODES = ['Normal', 'Screen', 'Multiply', 'Overlay', 'Add', 'Lighten', 'Darken', 'Difference', 'Soft Light'];
const Graph = {
  view: { x: 40, y: 60, z: 1 }, sel: null, mediaEls: new Map(),
  ensure() {
    if (S.graph) return;
    this.fromStack(true);
  },
  fromStack(silent) {
    const nodes = [{ id: 'src', type: 'source', x: 0, y: 120 }]; const edges = []; let prev = 'src'; let x = 300;
    S.stack.forEach(it => { const id = uid('n'); nodes.push({ id, type: 'effect', x, y: 120, item: JSON.parse(JSON.stringify({ ...it, _mstate: undefined })) }); edges.push({ from: prev, to: id, port: 'in' }); prev = id; x += 290; });
    nodes.push({ id: 'out', type: 'output', x: Math.max(x, 600), y: 80 }); edges.push({ from: prev, to: 'out', port: 'in' });
    S.graph = { nodes, edges }; if (!silent) { commit(); this.render(); this.fit(); toast('Graph rebuilt from your stack'); }
  },
  toStack() {
    const g = S.graph; const chain = []; let cur = g.edges.find(e => e.to === 'out' && e.port === 'in')?.from;
    while (cur && cur !== 'src') { const n = g.nodes.find(n => n.id === cur); if (!n || n.type !== 'effect') return toast('Only a straight chain of effects can go back to the Stack.'); chain.unshift(n); cur = g.edges.find(e => e.to === cur && e.port === 'in')?.from; }
    if (chain.length > MAX_STACK) return toast(`The Stack holds up to ${MAX_STACK} effects.`);
    S.stack = chain.map(n => ({ ...n.item, uid: uid() })); S.selected = S.stack.at(-1)?.uid || null; commit(); setTab('stack'); toast('Sent to the Stack');
  },
  node(id) { return S.graph.nodes.find(n => n.id === id); },
  inputOf(id, port) { return S.graph.edges.find(e => e.to === id && e.port === port)?.from; },
  // compile graph into engine ops
  compile(dt, loop, absT) {
    const ops = []; const memo = new Map(); let next = 0; const visiting = new Set();
    const ev = (id) => {
      if (!id) { const o = next++; ops.push({ op: 'empty', out: o }); return o; }
      if (memo.has(id)) return memo.get(id);
      if (visiting.has(id)) { const o = next++; ops.push({ op: 'empty', out: o }); return o; }
      visiting.add(id);
      const n = this.node(id); let out;
      if (!n) { out = next++; ops.push({ op: 'empty', out }); }
      else if (n.type === 'source') { out = next++; ops.push({ op: 'source', out }); }
      else if (n.type === 'media') { out = next++; ops.push({ op: 'media', out, id: n.id }); }
      else if (n.type === 'effect') { const i = ev(this.inputOf(id, 'in')); out = next++; const fx = FX.byId[n.item.fxId]; if (fx && n.item.visible !== false) { const m = evalMotion(fx, n.item, dt, loop, absT); ops.push({ op: 'effect', out, in: i, fx, controls: m.controls, clock: m.clock, index: ops.length }); } else ops.push({ op: 'effect', out, in: i, fx: null }); }
      else if (n.type === 'blend') { const a = ev(this.inputOf(id, 'a')), b = ev(this.inputOf(id, 'b')); const mk = this.inputOf(id, 'mask'); const m = mk ? ev(mk) : -1; out = next++; ops.push({ op: 'blend', out, a, b, mask: m, mode: BLEND_MODES.indexOf(n.mode || 'Normal'), amount: n.amount ?? 1 }); }
      else if (n.type === 'output') { out = ev(this.inputOf(id, 'in')); }
      visiting.delete(id); memo.set(id, out); return out;
    };
    const result = ev('out');
    return { ops, result };
  },
  renderOn(engine, comp, dt, loop, absT) { this.ensure(); this.syncMedia(engine); const { ops, result } = this.compile(dt, loop, absT); engine.renderGraph(ops, result, comp); },
  renderEngine(dt) {
    this.ensure();
    const g = geometry(1280); eng.resize(g.w, g.h);
    this.renderOn(eng, compOpts(), dt);
    const out = $('#gOut'); if (out) { if (out.width !== eng.width) { out.width = eng.width; out.height = eng.height; } out.getContext('2d').drawImage(eng.canvas, 0, 0); }
    const srcC = $('#gSrc'); if (srcC) srcC.getContext('2d').drawImage(thumbSrc, 0, 0, srcC.width, srcC.height);
  },
  syncMedia(engine) {
    for (const n of S.graph.nodes) if (n.type === 'media') {
      const m = this.mediaEls.get(n.id + ':' + JSON.stringify(n.media));
      if (m && (!m.uploaded || !m.uploaded.has(engine) || m.video)) { engine.setMedia(n.id, m.el); (m.uploaded ||= new Set()).add(engine); }
      if (!m) this.loadMedia(n);
    }
  },
  async loadMedia(n) {
    const key = n.id + ':' + JSON.stringify(n.media); if (this.mediaEls.has(key) || (this.loading ||= new Set()).has(key)) return; this.loading.add(key);
    let elx;
    if (n.media?.sample != null) elx = await loadImageURL(SAMPLE_IMGS[n.media.sample].src);
    else if (n.media?.gen) { genEng.resize(1600, 1000); genEng.timeOverride = 3; genEng.generate(GEN_FS, bgUniforms(n.media.gen.kind, n.media.gen.seed)); elx = document.createElement('canvas'); elx.width = 1600; elx.height = 1000; elx.getContext('2d').drawImage(genEng.canvas, 0, 0); genEng.timeOverride = null; if (S.src?.kind === 'gen') { genEng.resize(1600, 1000); } }
    else if (n.media?.url) { if ((n.media.type || '').startsWith('video')) { elx = document.createElement('video'); elx.src = n.media.url; elx.muted = true; elx.loop = true; await new Promise(r => elx.onloadeddata = r); elx.play(); } else elx = await loadImageURL(n.media.url); }
    if (!elx) return;
    this.mediaEls.set(key, { el: elx, video: elx.tagName === 'VIDEO' }); requestRender(); this.render();
  },
  onSource() { requestRender(); },
  // ----- UI -----
  init() {
    const gv = $('#graph');
    $('#gAdd').onclick = e => this.addMenu(e.currentTarget.getBoundingClientRect(), this.centerWorld());
    $('#gBg').onclick = () => openBackgrounds(pick => this.addMedia(pick, this.centerWorld()));
    $('#gUpload').onclick = () => { const f = $('#fileIn'); const prev = f.onchange; f.onchange = () => { const file = f.files[0]; f.value = ''; f.onchange = prev; if (file) this.addMedia({ url: URL.createObjectURL(file), type: file.type, name: file.name }, this.centerWorld()); }; f.click(); };
    $('#gFit').onclick = () => this.fit(); $('#gTidy').onclick = () => this.tidy();
    $('#gFrom').onclick = () => this.fromStack(); $('#gTo').onclick = () => this.toStack();
    $('#gSave').onclick = () => Projects.save();
    // pan / zoom
    gv.addEventListener('pointerdown', e => { if (e.target !== gv && e.target !== $('#gworld') && e.target.id !== 'gwires') return; this.select(null); const sx = e.clientX, sy = e.clientY, ox = this.view.x, oy = this.view.y; gv.setPointerCapture(e.pointerId); const mv = ev => { this.view.x = ox + ev.clientX - sx; this.view.y = oy + ev.clientY - sy; this.applyView(); }; const up = () => { gv.removeEventListener('pointermove', mv); gv.removeEventListener('pointerup', up); }; gv.addEventListener('pointermove', mv); gv.addEventListener('pointerup', up); });
    gv.addEventListener('wheel', e => { e.preventDefault(); const r = gv.getBoundingClientRect(); const mx = e.clientX - r.left, my = e.clientY - r.top; const z0 = this.view.z, z1 = clamp(z0 * (e.deltaY > 0 ? 0.92 : 1.08), 0.25, 2); this.view.x = mx - (mx - this.view.x) * z1 / z0; this.view.y = my - (my - this.view.y) * z1 / z0; this.view.z = z1; this.applyView(); }, { passive: false });
    gv.addEventListener('dblclick', e => { if (e.target.closest('.node')) return; const p = this.toWorld(e.clientX, e.clientY); this.pickEffect(e.clientX, e.clientY, fxId => this.addEffectNode(fxId, p)); });
  },
  centerWorld() { const r = $('#graph').getBoundingClientRect(); return this.toWorld(r.left + r.width / 2 - 120, r.top + r.height / 2 - 60); },
  toWorld(cx, cy) { const r = $('#graph').getBoundingClientRect(); return { x: (cx - r.left - this.view.x) / this.view.z, y: (cy - r.top - this.view.y) / this.view.z }; },
  applyView() { $('#gworld').style.transform = `translate(${this.view.x}px,${this.view.y}px) scale(${this.view.z})`; $('#gZoom').textContent = Math.round(this.view.z * 100) + '%'; },
  select(id) { this.sel = id; $$('.node').forEach(n => n.classList.toggle('sel', n.dataset.id === id)); this.inspector(); },
  addEffectNode(fxId, p, connectFrom) {
    const fx = FX.byId[fxId]; const id = uid('n');
    S.graph.nodes.push({ id, type: 'effect', x: p.x, y: p.y, item: { uid: uid(), fxId, controls: { ...fx.defaults }, visible: true, motion: { enabled: false, preset: fx.motion?.def || 'breathe', speed: 1, intensity: 1 } } });
    if (connectFrom) S.graph.edges.push({ from: connectFrom, to: id, port: 'in' });
    commit(); this.render(); this.select(id); requestRender();
  },
  addMedia(media, p) { const id = uid('n'); S.graph.nodes.push({ id, type: 'media', x: p.x, y: p.y, media }); commit(); this.render(); requestRender(); },
  addMenu(r, p) {
    const m = el(`<div class="popmenu" style="left:${r.left}px;top:${r.bottom + 6}px"><button class="mi" data-a="fx">${icon('sparkle')}<span><b>Effect</b><small>Any of the ${FX.list.length} effects</small></span></button><button class="mi" data-a="blend">${icon('layers')}<span><b>Blend</b><small>Mix two branches, with an optional mask</small></span></button><button class="mi" data-a="media">${icon('image')}<span><b>Background</b><small>A photo or generated image as an input</small></span></button><button class="mi" data-a="src">${icon('video')}<span><b>Source</b><small>Another tap of your main media</small></span></button></div>`);
    document.body.appendChild(m);
    m.onclick = e => { const a = e.target.closest('[data-a]')?.dataset.a; m.remove();
      if (a === 'fx') this.pickEffect(r.left, r.bottom + 6, fxId => this.addEffectNode(fxId, p));
      if (a === 'blend') { S.graph.nodes.push({ id: uid('n'), type: 'blend', x: p.x, y: p.y, mode: 'Screen', amount: 1 }); commit(); this.render(); }
      if (a === 'media') openBackgrounds(pick => this.addMedia(pick, p));
      if (a === 'src') { S.graph.nodes.push({ id: uid('n'), type: 'source', x: p.x, y: p.y }); commit(); this.render(); }
    };
    setTimeout(() => document.addEventListener('click', ev => { if (!m.contains(ev.target)) m.remove(); }, { once: true }));
  },
  pickEffect(x, y, cb) {
    const pk = el(`<div class="picker" style="left:${Math.min(x, innerWidth - 320)}px;top:${Math.min(y, innerHeight - 440)}px"><input placeholder="Search ${FX.list.length} effects"><div class="lst"></div></div>`);
    document.body.appendChild(pk); const inp = pk.querySelector('input'), lst = pk.querySelector('.lst');
    const draw = () => { const q = inp.value.toLowerCase(); lst.innerHTML = ''; FX.list.filter(f => !q || f.name.toLowerCase().includes(q) || f.cat.toLowerCase().includes(q)).slice(0, 80).forEach(f => { const b = el(`<button class="fxrow"><span>${f.name}</span><small style="color:var(--dim)">${f.cat}</small></button>`); b.prepend(fxThumb(f.id)); b.onclick = () => { pk.remove(); cb(f.id); }; lst.appendChild(b); }); };
    inp.oninput = draw; draw(); inp.focus(); inp.onkeydown = e => { if (e.key === 'Escape') pk.remove(); if (e.key === 'Enter') lst.querySelector('button')?.click(); e.stopPropagation(); };
    setTimeout(() => document.addEventListener('pointerdown', function h(ev) { if (!pk.contains(ev.target)) { pk.remove(); document.removeEventListener('pointerdown', h); } }));
  },
  portPos(n, port) {
    const w = n.type === 'output' ? 420 : 236;
    if (port === 'out') return { x: n.x + w + 1, y: n.y + 24 };
    const off = n.type === 'blend' ? { a: 24, b: 92, mask: 128 }[port] : 24;
    return { x: n.x - 1, y: n.y + off };
  },
  render() {
    if (!S.graph) return; const world = $('#gworld'); $$('.node', world).forEach(n => n.remove()); const ins = $('.ginspect'); if (ins) ins.remove();
    for (const n of S.graph.nodes) world.appendChild(this.nodeEl(n));
    this.drawWires(); this.applyView(); this.select(this.sel && this.node(this.sel) ? this.sel : null);
  },
  nodeEl(n) {
    const titles = { source: ['Source', 'Your media'], output: ['Output', 'Final frame'], blend: ['Blend', n.mode || 'Normal'], media: ['Background', n.media?.name || (n.media?.gen ? BG_KINDS.find(b => b.k === n.media.gen.kind)?.name : 'Photo')] };
    const fx = n.type === 'effect' ? FX.byId[n.item.fxId] : null;
    const [t, s] = fx ? [fx.name, fx.cat] : titles[n.type];
    const d = el(`<div class="node ${n.type}" data-id="${n.id}" style="left:${n.x}px;top:${n.y}px"><div class="nh"><span class="grip" style="color:var(--dim)">${icon('grip')}</span><span style="flex:1"><b>${t}</b><small>${s}</small></span>${n.type === 'effect' || n.type === 'blend' || n.type === 'media' || (n.type === 'source' && n.id !== 'src') ? `<button class="iconbtn del" style="width:24px;height:24px">${icon('x')}</button>` : ''}</div><div class="nb"></div></div>`);
    const body = d.querySelector('.nb');
    if (n.type === 'source') { body.innerHTML = `<div class="preview"><canvas id="${n.id === 'src' ? 'gSrc' : ''}" width="216" height="140"></canvas></div>`; if (n.id !== 'src') body.querySelector('canvas').getContext('2d').drawImage(thumbSrc, 0, 0, 216, 140); }
    if (n.type === 'output') { body.innerHTML = `<div class="preview"><canvas id="gOut"></canvas></div><div style="display:flex;gap:6px;margin-top:8px;justify-content:flex-end"><button class="btn sm" data-a="exp">${icon('download')} Export</button></div>`; body.querySelector('[data-a=exp]').onclick = () => Exporter.toggle(); }
    if (n.type === 'effect') { const b = el(`<div class="ctl" style="cursor:pointer"><label>Switch effect</label><span class="v">${fx.name}</span></div>`); b.onclick = e => this.pickEffect(e.clientX, e.clientY, id => { n.item.fxId = id; n.item.controls = { ...FX.byId[id].defaults }; commit(); this.render(); this.select(n.id); requestRender(); }); body.appendChild(b); const th = fxThumb(fx.id); th.style.cssText = 'width:100%;border-radius:8px;display:block;aspect-ratio:3/2'; body.appendChild(th); }
    if (n.type === 'blend') { body.appendChild(controlRow({ type: 'modes', label: 'Mode', options: BLEND_MODES }, BLEND_MODES.indexOf(n.mode || 'Normal'), v => { n.mode = BLEND_MODES[v]; commit(); requestRender(); d.querySelector('small').textContent = n.mode; })); body.appendChild(controlRow({ type: 'range', label: 'Amount', min: 0, max: 1, step: 0.01 }, n.amount ?? 1, (v, f) => { n.amount = v; requestRender(); if (f) commit(); })); body.appendChild(el(`<div style="height:14px"></div>`)); [['a', 24, 'A'], ['b', 92, 'B'], ['mask', 128, 'Mask']].forEach(([p, y, l]) => d.appendChild(el(`<span class="plabel" style="top:${y - 6}px;left:12px;display:none">${l}</span>`))); }
    if (n.type === 'media') { const m = this.mediaEls.get(n.id + ':' + JSON.stringify(n.media)); const c = document.createElement('canvas'); c.width = 216; c.height = 140; c.style.cssText = 'width:100%;border-radius:8px;display:block'; if (m) { const e = m.el; const w = e.videoWidth || e.naturalWidth || e.width, h = e.videoHeight || e.naturalHeight || e.height; const k = Math.max(216 / w, 140 / h); c.getContext('2d').drawImage(e, (216 - w * k) / 2, (140 - h * k) / 2, w * k, h * k); } else this.loadMedia(n); body.appendChild(c); }
    // ports
    if (n.type !== 'output') { const p = el(`<span class="port out" data-port="out"></span>`); d.appendChild(p); this.wireDrag(p, n); }
    const ins = n.type === 'effect' || n.type === 'output' ? [['in', 24]] : n.type === 'blend' ? [['a', 24], ['b', 92], ['mask', 128]] : [];
    ins.forEach(([port, y]) => { const p = el(`<span class="port in" data-port="${port}" title="${port}" style="top:${y - 6}px"></span>`); p.dataset.node = n.id; d.appendChild(p); });
    // drag node
    const hd = d.querySelector('.nh');
    hd.addEventListener('pointerdown', e => { if (e.target.closest('button')) return; e.stopPropagation(); this.select(n.id); hd.setPointerCapture(e.pointerId); let lx = e.clientX, ly = e.clientY; const mv = ev => { n.x += (ev.clientX - lx) / this.view.z; n.y += (ev.clientY - ly) / this.view.z; lx = ev.clientX; ly = ev.clientY; d.style.left = n.x + 'px'; d.style.top = n.y + 'px'; this.drawWires(); }; const up = () => { hd.removeEventListener('pointermove', mv); hd.removeEventListener('pointerup', up); commit(); }; hd.addEventListener('pointermove', mv); hd.addEventListener('pointerup', up); });
    d.addEventListener('pointerdown', e => { if (!e.target.closest('.port')) this.select(n.id); });
    const del = d.querySelector('.del'); if (del) del.onclick = () => this.remove(n.id);
    return d;
  },
  wireDrag(portEl, n) {
    portEl.addEventListener('pointerdown', e => {
      e.stopPropagation(); e.preventDefault(); const svg = $('#gwires'); const tmp = document.createElementNS('http://www.w3.org/2000/svg', 'path'); tmp.setAttribute('class', 'live'); svg.appendChild(tmp);
      const a = this.portPos(n, 'out');
      const mv = ev => { const b = this.toWorld(ev.clientX, ev.clientY); tmp.setAttribute('d', this.curve(a, b)); };
      const up = ev => {
        document.removeEventListener('pointermove', mv); document.removeEventListener('pointerup', up); tmp.remove();
        const t = document.elementFromPoint(ev.clientX, ev.clientY);
        if (t && t.classList.contains('port') && t.classList.contains('in')) { const to = t.dataset.node, port = t.dataset.port; if (to !== n.id) { S.graph.edges = S.graph.edges.filter(x => !(x.to === to && x.port === port)); S.graph.edges.push({ from: n.id, to, port }); commit(); this.drawWires(); requestRender(); } }
        else if (!t || !t.closest('.node')) { const p = this.toWorld(ev.clientX, ev.clientY); this.pickEffect(ev.clientX, ev.clientY, fxId => this.addEffectNode(fxId, { x: p.x, y: p.y - 24 }, n.id)); }
      };
      document.addEventListener('pointermove', mv); document.addEventListener('pointerup', up);
    });
  },
  curve(a, b) { const dx = Math.max(40, Math.abs(b.x - a.x) * 0.5); return `M${a.x},${a.y} C${a.x + dx},${a.y} ${b.x - dx},${b.y} ${b.x},${b.y}`; },
  drawWires() {
    const svg = $('#gwires'); svg.innerHTML = '';
    S.graph.edges.forEach((e, i) => { const A = this.node(e.from), B = this.node(e.to); if (!A || !B) return; const p = document.createElementNS('http://www.w3.org/2000/svg', 'path'); p.setAttribute('d', this.curve(this.portPos(A, 'out'), this.portPos(B, e.port))); p.onclick = () => { S.graph.edges.splice(i, 1); commit(); this.drawWires(); requestRender(); }; p.appendChild(document.createElementNS('http://www.w3.org/2000/svg', 'title')).textContent = 'Click to disconnect'; svg.appendChild(p); });
  },
  remove(id) { if (id === 'src' || id === 'out') return; S.graph.nodes = S.graph.nodes.filter(n => n.id !== id); S.graph.edges = S.graph.edges.filter(e => e.from !== id && e.to !== id); this.sel = null; commit(); this.render(); requestRender(); },
  duplicate(id) { const n = this.node(id); if (!n || n.type === 'source' || n.type === 'output') return; const c = JSON.parse(JSON.stringify(n)); c.id = uid('n'); c.x += 30; c.y += 30; if (c.item) c.item.uid = uid(); S.graph.nodes.push(c); commit(); this.render(); this.select(c.id); },
  fit() {
    if (!S.graph) return; const r = $('#graph').getBoundingClientRect(); const xs = S.graph.nodes.map(n => n.x), ys = S.graph.nodes.map(n => n.y);
    const minX = Math.min(...xs), maxX = Math.max(...S.graph.nodes.map(n => n.x + (n.type === 'output' ? 420 : 236))), minY = Math.min(...ys), maxY = Math.max(...ys) + 320;
    const z = clamp(Math.min((r.width - 120) / (maxX - minX), (r.height - 140) / (maxY - minY)), 0.3, 1.1);
    this.view = { z, x: (r.width - (maxX - minX) * z) / 2 - minX * z, y: 70 - minY * z + Math.max(0, (r.height - 140 - (maxY - minY) * z) / 2) }; this.applyView();
  },
  tidy() {
    const depth = new Map(); const dfs = (id, d) => { if ((depth.get(id) ?? -1) >= d) return; depth.set(id, d); S.graph.edges.filter(e => e.from === id).forEach(e => dfs(e.to, d + 1)); };
    S.graph.nodes.filter(n => n.type === 'source' || n.type === 'media').forEach(n => dfs(n.id, 0));
    const cols = new Map(); S.graph.nodes.forEach(n => { const d = n.type === 'output' ? Math.max(...depth.values(), 1) : (depth.get(n.id) ?? 0); if (!cols.has(d)) cols.set(d, []); cols.get(d).push(n); });
    [...cols.entries()].forEach(([d, ns]) => ns.forEach((n, i) => { n.x = d * 300; n.y = 60 + i * 290; }));
    commit(); this.render(); this.fit();
  },
  inspector() {
    const old = $('.ginspect'); if (old) old.remove();
    const n = this.sel && this.node(this.sel); if (!n || n.type !== 'effect') return;
    const it = n.item, fx = FX.byId[it.fxId];
    const box = el(`<div class="ginspect"><div class="side-h"><span class="kicker">${fx.name}</span><button class="iconbtn">${icon('x')}</button></div><div class="rp"></div></div>`);
    box.querySelector('.iconbtn').onclick = () => this.select(null);
    const rp = box.querySelector('.rp');
    if (fx.motion) rp.appendChild(Panels.motionBox(it, fx, () => this.inspector()));
    const wrap = el('<div></div>'); const draw = () => { wrap.innerHTML = ''; visibleControls(fx, it.controls).forEach(c => wrap.appendChild(controlRow(c, it.controls[c.key], (v, f, rebuild) => { it.controls[c.key] = v; requestRender(); if (f) commit(); if (rebuild) draw(); }))); };
    draw(); rp.appendChild(wrap);
    const origRender = Panels.renderRight; // motion box re-render hook
    $('#graph').appendChild(box);
  },
};
