// ===== Export: images (PNG/JPG) and video (MP4/WebM via WebCodecs, MediaRecorder fallback) =====
const IMG_RES = [['720', 'HD — 720px'], ['1080', 'Full HD — 1080px'], ['2048', '2K — 2048px'], ['3840', '4K — 3840px'], ['original', 'Original size']];
const VID_RES = [['720', 'HD — 720p'], ['1080', 'Full HD — 1080p'], ['1440', '2K — 1440p'], ['2160', '4K — 2160p']];
const Exporter = {
  opts: Object.assign({ kind: 'image', imgRes: '2048', imgFmt: 'image/png', vidRes: '1080', vidFmt: 'video/mp4', fps: '30', dur: '5' }, LS.get('export', {})),
  busy: false, cancel: false, xe: null,
  engine() { if (!this.xe) this.xe = new Engine(document.createElement('canvas'), { preserve: true }); return this.xe; },
  canVideo() { return S.src?.kind === 'video' || S.src?.gen?.anim || anyMotion() || S.stack.some(i => i.visible && (FX.byId[i.fxId].usesTime || FX.byId[i.fxId].history)); },
  toggle() { const ex = $('#exportPop'); if (ex) return ex.remove(); this.open(); },
  open() {
    const o = this.opts; if (o.kind === 'video' && !this.canVideo()) o.kind = 'image';
    const pop = el(`<div class="exportpop" id="exportPop"><div class="seg"><button data-k="image" class="${o.kind === 'image' ? 'on' : ''}">${icon('image')}&nbsp;Image</button><button data-k="video" class="${o.kind === 'video' ? 'on' : ''}">${icon('video')}&nbsp;Video</button></div><div class="body"></div></div>`);
    document.body.appendChild(pop);
    pop.querySelectorAll('[data-k]').forEach(b => b.onclick = () => { o.kind = b.dataset.k; pop.remove(); this.open(); });
    const body = pop.querySelector('.body');
    const sel = (label, key, list) => { const c = { type: 'modes', label, options: list.map(x => x[1]) }; body.appendChild(controlRow(c, Math.max(0, list.findIndex(x => x[0] === o[key])), v => { o[key] = list[v][0]; LS.set('export', o); this.note(pop); })); };
    if (o.kind === 'image') { sel('Resolution', 'imgRes', IMG_RES); sel('Format', 'imgFmt', [['image/png', 'PNG'], ['image/jpeg', 'JPG'], ['image/webp', 'WebP']]); }
    else { sel('Resolution', 'vidRes', VID_RES); sel('Format', 'vidFmt', [['video/mp4', 'MP4'], ['video/webm', 'WebM']]); sel('Frame rate', 'fps', [['24', '24 FPS'], ['30', '30 FPS'], ['60', '60 FPS']]); if (S.src?.kind !== 'video') sel('Length', 'dur', [['3', '3 seconds'], ['5', '5 seconds'], ['8', '8 seconds'], ['12', '12 seconds']]); }
    body.appendChild(el(`<div class="note"></div>`)); this.note(pop);
    body.appendChild(el(`<div class="prog hidden"><i></i></div>`));
    const go = el(`<button class="btn primary block">${icon('download')} Export</button>`); go.onclick = () => this.run(pop); body.appendChild(go);
    if (o.kind === 'image') { const cp = el(`<button class="btn ghost block" style="margin-top:4px">${icon('copy')} Copy to clipboard</button>`); cp.onclick = () => this.copy(); body.appendChild(cp); }
    setTimeout(() => document.addEventListener('pointerdown', function h(e) { if (!pop.contains(e.target) && !e.target.closest('#exportBtn')) { if (!Exporter.busy) pop.remove(); document.removeEventListener('pointerdown', h); } }));
  },
  note(pop) {
    const o = this.opts, n = pop.querySelector('.note'); if (!n) return;
    if (o.kind === 'image') { const g = this.size(); n.textContent = `${g.w} × ${g.h}px with every effect baked in.`; }
    else { const g = this.size(); n.textContent = (!this.canVideo() ? 'Nothing is moving yet: turn on Motion for an effect, or use a video or a live background. ' : '') + `${g.w} × ${g.h} · ${S.src?.kind === 'video' ? 'full clip' : o.dur + 's seamless loop'}. ` + (o.vidFmt === 'video/webm' ? 'WebM keeps the sharpest colour detail.' : 'MP4 plays everywhere.'); }
  },
  size() {
    const o = this.opts;
    if (o.kind === 'image') { if (o.imgRes === 'original') { const g = geometry(); return { w: Math.round(g.natW), h: Math.round(g.natH) }; } const g = geometry(+o.imgRes); return { w: g.w, h: g.h }; }
    const g0 = geometry(); const short = +o.vidRes; const k = short / Math.min(g0.natW, g0.natH);
    let w = Math.round(g0.natW * k / 2) * 2, h = Math.round(g0.natH * k / 2) * 2; return { w, h };
  },
  // Render one frame of the current composition into the export engine.
  async frame(xe, w, h, t, loop) {
    xe.resize(w, h);
    if (S.src?.gen?.anim) { genEng.timeOverride = t; genEng.generate(GEN_FS, bgUniforms(S.src.gen.kind, S.src.gen.seed)); xe.uploadSource(genEng.canvas); genEng.timeOverride = null; }
    else if (S.src) xe.uploadSource(S.src.el);
    if (S.secondaryEl) xe.setSecondary(S.secondaryEl); else xe.setSecondary(null);
    const pre = document.createElement('canvas'), post = document.createElement('canvas');
    for (const [c, under] of [[pre, true], [post, false]]) { c.width = w; c.height = h; const x = c.getContext('2d'); S.layers.filter(l => !!l.under === under).forEach(l => drawLayer(x, l, w, h)); }
    xe.setOverlay('pre', S.layers.some(l => l.under) ? pre : null); xe.setOverlay('post', S.layers.some(l => !l.under) ? post : null);
    xe.timeOverride = t;
    const comp = { adjust: S.adjust, masks: S.masks, compare: -1, crop: geometry().crop };
    if (S.tab === 'graph') Graph.renderOn(xe, comp, 1 / 30, loop, t);
    else xe.render(liveStack(1 / 30, loop, t), comp);
  },
  async run(pop) {
    if (this.busy) { this.cancel = true; return; }
    const o = this.opts; this.busy = true; this.cancel = false; this.saved = null;
    const prog = pop.querySelector('.prog'), bar = prog.querySelector('i'), btn = pop.querySelector('.btn.primary');
    prog.classList.remove('hidden'); btn.innerHTML = 'Cancel';
    const setP = p => { bar.style.width = (p * 100).toFixed(1) + '%'; };
    try {
      const { w, h } = this.size(); const xe = this.engine(); const base = (S.project.name || 'stipple').replace(/[^\w-]+/g, '-').toLowerCase();
      if (o.kind === 'image') {
        await this.frame(xe, w, h, eng.time, null); setP(1);
        const blob = await new Promise(r => xe.canvas.toBlob(r, o.imgFmt, 0.95));
        this.saved = await download(blob, `${base}-${w}x${h}.${o.imgFmt.split('/')[1].replace('jpeg', 'jpg')}`);
      } else {
        const fps = +o.fps; const isVid = S.src?.kind === 'video';
        const dur = isVid ? Math.min(60, S.src.el.duration || 5) : +o.dur;
        const N = Math.max(1, Math.round(dur * fps)); const loop = isVid ? null : dur;
        const blob = await this.encode(xe, w, h, fps, N, o.vidFmt, async (i) => {
          const t = i / fps;
          if (isVid) { const v = S.src.el; v.pause(); await seek(v, Math.min(t, v.duration - 0.001)); }
          await this.frame(xe, w, h, t, loop);
          setP((i + 1) / N);
        });
        this.saved = blob ? await download(blob, `${base}-${w}x${h}-${fps}fps.${o.vidFmt.includes('mp4') && blob.type.includes('mp4') ? 'mp4' : 'webm'}`) : false;
        if (isVid) S.src.el.play().catch(() => {});
      }
      if (this.cancel) toast('Export cancelled'); else if (this.saved !== false) toast('Export ready ✓');
    } catch (e) { console.error(e); toast('Export failed: ' + (e.message || e), 4000); }
    this.busy = false; pop.remove();
  },
  async encode(xe, w, h, fps, N, mime, renderFrame) {
    const mp4 = mime === 'video/mp4';
    if (typeof VideoEncoder !== 'undefined') {
      const codecs = mp4 ? ['avc1.640034', 'avc1.640033', 'avc1.4d0034', 'avc1.42003e', 'avc1.42001f'] : ['vp09.00.40.08', 'vp09.00.10.08', 'vp8'];
      let cfg = null;
      for (const codec of codecs) { const c = { codec, width: w, height: h, bitrate: Math.round(Math.min(60e6, w * h * fps * 0.18)), framerate: fps }; try { if ((await VideoEncoder.isConfigSupported(c)).supported) { cfg = c; break; } } catch {} }
      if (cfg) {
        const muxer = mp4 ? new Mp4Muxer.Muxer({ target: new Mp4Muxer.ArrayBufferTarget(), video: { codec: 'avc', width: w, height: h, frameRate: fps }, fastStart: 'in-memory' })
                          : new WebMMuxer.Muxer({ target: new WebMMuxer.ArrayBufferTarget(), video: { codec: cfg.codec.startsWith('vp8') ? 'V_VP8' : 'V_VP9', width: w, height: h, frameRate: fps } });
        let err = null;
        const enc = new VideoEncoder({ output: (chunk, meta) => muxer.addVideoChunk(chunk, meta), error: e => { err = e; } });
        enc.configure(cfg);
        for (let i = 0; i < N; i++) {
          if (this.cancel || err) break;
          await renderFrame(i);
          const vf = new VideoFrame(xe.canvas, { timestamp: Math.round(i * 1e6 / fps), duration: Math.round(1e6 / fps) });
          enc.encode(vf, { keyFrame: i % (fps * 2) === 0 }); vf.close();
          if (enc.encodeQueueSize > 6) await new Promise(r => setTimeout(r, 0));
          if (i % 4 === 0) await new Promise(r => setTimeout(r, 0));
        }
        await enc.flush(); enc.close();
        if (err) throw err; if (this.cancel) return null;
        muxer.finalize();
        return new Blob([muxer.target.buffer], { type: mime });
      }
    }
    // Fallback: real-time MediaRecorder capture (WebM)
    const stream = xe.canvas.captureStream(0); const track = stream.getVideoTracks()[0];
    const rec = new MediaRecorder(stream, { mimeType: MediaRecorder.isTypeSupported('video/webm;codecs=vp9') ? 'video/webm;codecs=vp9' : 'video/webm', videoBitsPerSecond: 12e6 });
    const chunks = []; rec.ondataavailable = e => chunks.push(e.data); rec.start();
    for (let i = 0; i < N && !this.cancel; i++) { await renderFrame(i); track.requestFrame && track.requestFrame(); await new Promise(r => setTimeout(r, 1000 / fps)); }
    await new Promise(r => { rec.onstop = r; rec.stop(); });
    return this.cancel ? null : new Blob(chunks, { type: 'video/webm' });
  },
  async copy() { try { const { w, h } = this.size(); const xe = this.engine(); await this.frame(xe, w, h, eng.time, null); const blob = await new Promise(r => xe.canvas.toBlob(r, 'image/png')); await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]); toast('Copied to clipboard ✓'); } catch (e) { toast('Copy failed — your browser blocked clipboard access.'); } },
};
function seek(v, t) { return new Promise(r => { if (Math.abs(v.currentTime - t) < 1e-4 && v.readyState >= 2) return r(); const done = () => { v.removeEventListener('seeked', done); r(); }; v.addEventListener('seeked', done); v.currentTime = t; }); }
// Inside a claude.ai artifact, saves go through the host's downloads capability; when self-hosted, a normal download.
let HOST_DL = null; try { if (window.claude && typeof window.claude.use === 'function') window.claude.use('downloads').then(d => { HOST_DL = d; }).catch(() => {}); } catch {}
async function download(blob, name) {
  if (HOST_DL) {
    try { await HOST_DL.save({ filename: name, data: blob }); return true; }
    catch (e) { const c = e && e.code; if (c === 'declined') { toast('Save cancelled'); return false; } if (c === 'rate_limited') { toast('A save prompt is already open'); return false; } if (c === 'too_large' || c === 'rejected_extension' || c === 'host_unavailable' || c === 'extension_not_enabled') { toast('Could not save here: ' + (e.message || c), 4000); return false; } }
  }
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 30000); return true;
}

// ===== Projects (IndexedDB) =====
const DB = {
  db: null,
  open() { if (this.db) return Promise.resolve(this.db); return new Promise((res, rej) => { const r = indexedDB.open('stipple', 1); r.onupgradeneeded = () => r.result.createObjectStore('projects', { keyPath: 'id' }); r.onsuccess = () => { this.db = r.result; res(this.db); }; r.onerror = () => rej(r.error); }); },
  async tx(mode, fn) { const db = await this.open(); return new Promise((res, rej) => { const t = db.transaction('projects', mode); const st = t.objectStore('projects'); const out = fn(st); t.oncomplete = () => res(out && out.result !== undefined ? out.result : out); t.onerror = () => rej(t.error); }); },
  put(p) { return this.tx('readwrite', s => s.put(p)); },
  del(id) { return this.tx('readwrite', s => s.delete(id)); },
  async all() { const db = await this.open(); return new Promise(res => { const out = []; const c = db.transaction('projects').objectStore('projects').openCursor(); c.onsuccess = () => { const cur = c.result; if (cur) { out.push(cur.value); cur.continue(); } else res(out.sort((a, b) => b.updated - a.updated)); }; }); },
};
const Projects = {
  async save(silent) { try { await this._save(silent); } catch (e) { toast('Could not save here — this browser blocked local storage.', 3500); } },
  async _save(silent) {
    if (!S.project.id) S.project.id = uid('p');
    S.project.name = $('#projName').value.trim() || 'Untitled project';
    const t = document.createElement('canvas'); const k = 360 / Math.max(viewCanvas.width, viewCanvas.height); t.width = Math.round(viewCanvas.width * k); t.height = Math.round(viewCanvas.height * k); t.getContext('2d').drawImage(viewCanvas, 0, 0, t.width, t.height);
    const media = { kind: S.src?.kind, name: S.src?.name, sample: S.src?.sample, gen: S.src?.gen };
    if (S.src?.file) media.blob = S.src.file; if (S.src?.file) media.type = S.src.file.type;
    await DB.put({ id: S.project.id, name: S.project.name, updated: Date.now(), thumb: t.toDataURL('image/jpeg', 0.75), state: snapshot(), media });
    if (!silent) toast('Project saved ✓');
  },
  async load(p) {
    const m = p.media || {};
    if (m.blob) { const f = new File([m.blob], m.name || 'media', { type: m.type || m.blob.type }); await loadFile(f); }
    else if (m.sample != null) await useSample(m.sample);
    else if (m.gen) setSourceGen(m.gen.kind, m.gen.seed);
    S.project = { id: p.id, name: p.name }; $('#projName').value = p.name; $('#gProjName').textContent = p.name;
    restore(p.state); History.undo = []; History.redo = []; History.last = p.state;
    toast('Opened “' + p.name + '”');
  },
  newProject() { S.project = { id: null, name: 'Untitled project' }; $('#projName').value = S.project.name; S.stack = []; S.layers = []; S.masks = []; S.adjust = { ...DEFAULT_ADJUST }; S.crop = { aspect: 'original', zoom: 1, x: 0.5, y: 0.5 }; S.graph = null; Tools.layersDirty = true; commit(); layoutCanvas(); Panels.renderRight(); Library.markActive(); requestRender(); },
  async openModal() {
    let list = []; try { list = await DB.all(); } catch { toast('Saved projects are not available in this browser view.', 3500); }
    const bg = el(`<div class="modal-bg"><div class="modal"><div class="modal-h"><h3>Projects</h3><button class="iconbtn x">${icon('x')}</button></div><div class="pgrid"></div></div></div>`);
    document.body.appendChild(bg); const close = () => bg.remove(); bg.querySelector('.x').onclick = close; bg.onclick = e => { if (e.target === bg) close(); };
    const g = bg.querySelector('.pgrid');
    const nw = el(`<button class="pcard new"><span>${icon('plus', 22)}<br>New project</span></button>`); nw.onclick = () => { close(); this.newProject(); }; g.appendChild(nw);
    list.forEach(p => { const c = el(`<div class="pcard"><button class="im" style="background-image:url(${p.thumb});width:100%;display:block"></button><div class="m"><span style="min-width:0"><b>${p.name.replace(/</g, '&lt;')}</b><br><small>${new Date(p.updated).toLocaleString()}</small></span><span style="display:flex"><button class="iconbtn" data-a="dup" title="Duplicate">${icon('copy')}</button><button class="iconbtn" data-a="del" title="Delete">${icon('trash')}</button></span></div></div>`);
      c.querySelector('.im').onclick = () => { close(); this.load(p); };
      c.querySelector('[data-a=dup]').onclick = async () => { await DB.put({ ...p, id: uid('p'), name: p.name + ' copy', updated: Date.now() }); close(); this.openModal(); };
      c.querySelector('[data-a=del]').onclick = async (ev) => { const btn = ev.currentTarget; if (!btn.dataset.armed) { btn.dataset.armed = '1'; btn.style.color = 'var(--pink)'; btn.title = 'Click again to delete for good'; toast('Click the bin again to delete “' + p.name.replace(/</g, '&lt;') + '” — this cannot be undone'); setTimeout(() => { delete btn.dataset.armed; btn.style.color = ''; }, 3000); return; } await DB.del(p.id); close(); this.openModal(); };
      g.appendChild(c); });
    if (!list.length) g.appendChild(el(`<p class="subtle" style="grid-column:1/-1">Saved projects live in this browser. Press ⌘S any time to save.</p>`));
  },
};
