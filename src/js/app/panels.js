// ===== Live effect thumbnails =====
const Thumbs = {
  cache: new Map(), waiting: new Map(), queue: [], busy: false,
  invalidate() { this.cache.clear(); this.queue = []; for (const [id, set] of this.waiting) for (const c of set) if (c.isConnected) this.want(id, c); },
  want(fxId, canvas) {
    const hit = this.cache.get(fxId + '@' + srcVersion);
    if (hit) { this.paint(canvas, hit); return; }
    if (!this.waiting.has(fxId)) this.waiting.set(fxId, new Set());
    this.waiting.get(fxId).add(canvas);
    if (!this.queue.includes(fxId)) this.queue.push(fxId);
    this.pump();
  },
  paint(canvas, bmp) { if (canvas.width !== bmp.width) { canvas.width = bmp.width; canvas.height = bmp.height; } canvas.getContext('2d').drawImage(bmp, 0, 0); },
  pump() {
    if (this.busy) return; this.busy = true;
    const step = () => {
      const t0 = performance.now();
      while (this.queue.length && performance.now() - t0 < 14) {
        const id = this.queue.shift(); const fx = FX.byId[id]; if (!fx) continue;
        const set = this.waiting.get(id); if (!set || ![...set].some(c => c.isConnected)) continue;
        thumbEng.render([{ fx, controls: { ...fx.defaults }, clock: 1.2 }], {});
        const c = document.createElement('canvas'); c.width = 192; c.height = 128; c.getContext('2d').drawImage(thumbEng.canvas, 0, 0);
        this.cache.set(id + '@' + srcVersion, c);
        for (const cv of set) if (cv.isConnected) this.paint(cv, c);
        this.waiting.delete(id);
      }
      if (this.queue.length) requestAnimationFrame(step); else this.busy = false;
    };
    requestAnimationFrame(step);
  },
};
const thumbObserver = new IntersectionObserver(ents => ents.forEach(e => { if (e.isIntersecting) { const c = e.target; thumbObserver.unobserve(c); Thumbs.want(c.dataset.fx, c); } }), { rootMargin: '200px' });
function fxThumb(fxId, cls = '') { const c = document.createElement('canvas'); c.width = 192; c.height = 128; c.dataset.fx = fxId; if (cls) c.className = cls; thumbObserver.observe(c); return c; }

// ===== Left: effects library =====
const Library = {
  uploads: [],
  init() {
    $('#fxSearch').oninput = e => { S.ui.search = e.target.value.trim().toLowerCase(); this.render(); };
    this.renderChips(); this.render();
  },
  applyPanel() {},
  renderChips() {
    const box = $('#chips'); box.innerHTML = '';
    const nNew = FX.list.filter(f => f.isNew).length;
    const items = [['All', 'All', FX.list.length], ['New', 'New', nNew], ['Saved', 'Favorites', S.favorites.size], ['Motion', 'Motion', FX.list.filter(f => f.motion).length], ...CATEGORIES.map(c => [c, c, FX.list.filter(f => f.cat === c).length])];
    for (const [label, cat, n] of items) {
      const b = el(`<button class="chip ${S.ui.cat === cat ? 'on' : ''}" role="tab" aria-selected="${S.ui.cat === cat}">${label}<span>${n}</span></button>`);
      b.onclick = () => { S.ui.cat = cat; this.renderChips(); this.render(); $('#fxList').scrollTop = 0; };
      box.appendChild(b);
    }
    requestAnimationFrame(() => box.querySelector('.on')?.scrollIntoView({ block: 'nearest', inline: 'nearest' }));
  },
  filtered() {
    const q = S.ui.search;
    return FX.list.filter(f => {
      if (q && !(f.name.toLowerCase().includes(q) || f.cat.toLowerCase().includes(q) || f.id.includes(q) || f.desc.toLowerCase().includes(q))) return false;
      if (S.ui.cat === 'Favorites') return S.favorites.has(f.id);
      if (S.ui.cat === 'Motion') return !!f.motion;
      if (S.ui.cat === 'New') return f.isNew;
      if (CATEGORIES.includes(S.ui.cat)) return f.cat === S.ui.cat;
      return true;
    });
  },
  render() {
    const list = $('#fxList'); list.innerHTML = '';
    const items = this.filtered();
    if (!items.length) { list.appendChild(el(`<p class="empty-note">${S.ui.cat === 'Favorites' ? 'Nothing saved yet. Star an effect in the right panel to keep it here.' : 'No effects match that search.'}</p>`)); return; }
    const groups = S.ui.search ? [['Results', items]] : CATEGORIES.map(c => [c, items.filter(f => f.cat === c)]).filter(g => g[1].length);
    for (const [cat, fxs] of groups) {
      list.appendChild(el(`<div class="cat-h"><span>${cat}</span><span>${fxs.length}</span></div>`));
      const g = el(`<div class="fxgrid"></div>`);
      for (const f of fxs) {
        const card = el(`<button class="fxcard" data-id="${f.id}" title="${f.desc.replace(/"/g, '&quot;')}"><span class="th">${f.isNew ? '<i class="newdot">New</i>' : ''}</span><span class="nm">${f.name}</span></button>`);
        card.querySelector('.th').prepend(fxThumb(f.id));
        card.onclick = () => addEffect(f.id);
        g.appendChild(card);
      }
      list.appendChild(g);
    }
    this.markActive();
  },
  markActive() { const ids = new Set(S.stack.map(i => i.fxId)); $$('#fxList [data-id]').forEach(c => c.classList.toggle('active', ids.has(c.dataset.id))); },
  addUpload(file, url) { this.uploads.unshift({ name: file.name, url, type: file.type }); renderStrip(); },
};

// ===== Controls =====
function fmtVal(c, v) { if (c.type !== 'range') return v; const d = c.step >= 1 ? 0 : c.step >= 0.1 ? 1 : c.step >= 0.01 ? 2 : 3; return Number(v).toFixed(d); }
function visibleControls(fx, controls) { return fx.controls.filter(c => !c.when || Object.entries(c.when).every(([k, vals]) => vals.includes(Math.round(Number(controls[k] ?? fx.defaults[k]))))); }
function controlRow(c, value, onChange) {
  if (c.type === 'range') {
    const row = el(`<div class="ctl range" tabindex="0" role="slider" aria-label="${c.label}" aria-valuemin="${c.min}" aria-valuemax="${c.max}"><div class="top"><label>${c.label}</label><span class="v"></span></div><div class="track"><div class="fill"></div><div class="knob"></div></div></div>`);
    const fill = row.querySelector('.fill'), knob = row.querySelector('.knob'), vEl = row.querySelector('.v'), track = row.querySelector('.track');
    const paint = v => { const pct = ((v - c.min) / (c.max - c.min) * 100); fill.style.width = pct + '%'; knob.style.left = pct + '%'; vEl.textContent = fmtVal(c, v); row.setAttribute('aria-valuenow', v); };
    const set = (v, final) => { v = clamp(Math.round(v / c.step) * c.step, c.min, c.max); v = +v.toFixed(5); value = v; paint(v); onChange(v, final); };
    paint(value);
    let startX, startV, moved, onTrack;
    row.addEventListener('pointerdown', e => { if (e.target.tagName === 'INPUT') return; row.setPointerCapture(e.pointerId); startX = e.clientX; startV = value; moved = false; onTrack = !!e.target.closest('.track'); if (onTrack) { const r = track.getBoundingClientRect(); set(c.min + (e.clientX - r.left) / r.width * (c.max - c.min), false); startV = value; } row.classList.add('drag'); });
    row.addEventListener('pointermove', e => { if (startX == null) return; const r = track.getBoundingClientRect(); const dx = e.clientX - startX; if (Math.abs(dx) > 2) moved = true; if (!moved) return; const k = e.shiftKey ? 0.2 : 1; set(startV + dx / r.width * (c.max - c.min) * k, false); });
    row.addEventListener('pointerup', () => { if (startX == null) return; row.classList.remove('drag'); onChange(value, true); startX = null; });
    row.addEventListener('keydown', e => { const st = e.shiftKey ? c.step * 10 : c.step; if (e.key === 'ArrowRight' || e.key === 'ArrowUp') { e.preventDefault(); set(value + st, true); } if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') { e.preventDefault(); set(value - st, true); } });
    vEl.addEventListener('dblclick', () => edit()); row.addEventListener('dblclick', e => { if (!e.target.closest('.track')) edit(); });
    const edit = () => { if (row.querySelector('input.edit')) return; const inp = el(`<input class="edit" value="${fmtVal(c, value)}" aria-label="${c.label} value">`); row.querySelector('.top').appendChild(inp); inp.select(); const done = () => { if (inp.value !== '' && !isNaN(+inp.value)) set(+inp.value, true); inp.remove(); }; inp.onkeydown = e => { if (e.key === 'Enter') done(); if (e.key === 'Escape') inp.remove(); e.stopPropagation(); }; inp.onblur = done; };
    return row;
  }
  if (c.type === 'modes') {
    const labels = c.options.map(o => o.split(' — ')[0]);
    if (labels.length <= 3 && labels.join('').length <= 22) {
      const row = el(`<div class="ctl seg-row"><label>${c.label}</label><div class="segc" role="radiogroup" aria-label="${c.label}">${labels.map((o, i) => `<button role="radio" aria-checked="${Math.round(value) === i}" data-i="${i}" class="${Math.round(value) === i ? 'on' : ''}">${o}</button>`).join('')}</div></div>`);
      row.querySelectorAll('button').forEach(b => b.onclick = () => { row.querySelectorAll('button').forEach(x => { x.classList.toggle('on', x === b); x.setAttribute('aria-checked', x === b); }); onChange(+b.dataset.i, true, true); });
      return row;
    }
    const row = el(`<div class="ctl sel-row"><label>${c.label}</label><div class="selw"><select aria-label="${c.label}">${labels.map((o, i) => `<option value="${i}" ${Math.round(value) === i ? 'selected' : ''}>${o}</option>`).join('')}</select><span class="chev">${icon('chev', 12)}</span></div></div>`);
    row.querySelector('select').onchange = e => onChange(+e.target.value, true, true);
    return row;
  }
  if (c.type === 'color') {
    const row = el(`<div class="ctl col-row"><label>${c.label}</label><span class="colw"><span class="hex">${String(value).toUpperCase()}</span><input type="color" value="${value}" aria-label="${c.label}"></span></div>`);
    const inp = row.querySelector('input'), hx = row.querySelector('.hex'); inp.oninput = e => { hx.textContent = e.target.value.toUpperCase(); onChange(e.target.value, false); }; inp.onchange = e => onChange(e.target.value, true);
    return row;
  }
  if (c.type === 'toggle') {
    const row = el(`<div class="ctl tog-row" role="switch" tabindex="0" aria-checked="${!!value}" aria-label="${c.label}"><label>${c.label}</label><span class="switch ${value ? 'on' : ''}"></span></div>`);
    row.onkeydown = e => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); row.click(); } };
    row.onclick = () => { value = !value; row.querySelector('.switch').classList.toggle('on', value); row.setAttribute('aria-checked', value); onChange(value, true, true); };
    return row;
  }
  if (c.type === 'text') {
    const row = el(`<div class="ctl"><label>${c.label}</label><input type="text" value="${String(value ?? '').replace(/"/g, '&quot;')}"></div>`);
    row.querySelector('input').oninput = e => onChange(e.target.value, false); row.querySelector('input').onchange = e => onChange(e.target.value, true);
    return row;
  }
  if (c.type === 'image') {
    const row = el(`<div class="ctl"><label>${c.label}</label><span style="display:flex;gap:6px"><button class="btn sm">${eng.secondaryLoaded ? 'Replace' : 'Upload'}</button>${eng.secondaryLoaded ? '<button class="btn sm ghost">Clear</button>' : ''}</span></div>`);
    const [up, clr] = row.querySelectorAll('button');
    up.onclick = () => { const f = $('#imgIn'); f.onchange = async () => { const file = f.files[0]; if (!file) return; const img = await loadImageURL(URL.createObjectURL(file)); eng.setSecondary(img); S.secondaryEl = img; f.value = ''; requestRender(); Panels.renderRight(); }; f.click(); };
    if (clr) clr.onclick = () => { eng.setSecondary(null); S.secondaryEl = null; requestRender(); Panels.renderRight(); };
    return row;
  }
  return el('<div></div>');
}

// ===== Curve editor for the Curve effect =====
function curveEditor(item) {
  const box = el(`<div class="curve-ed"><canvas width="520" height="520"></canvas><div class="seg">${['Master', 'Red', 'Green', 'Blue'].map((n, i) => `<button data-ch="${'MRGB'[i]}" class="${i === 0 ? 'on' : ''}" style="flex:1">${n}</button>`).join('')}</div></div>`);
  const cv = box.querySelector('canvas'); let ch = 'M'; const ctx = cv.getContext('2d');
  const pts = () => [0, 1, 2, 3].map(i => item.controls['point' + ch + (i + 1)]);
  const draw = () => {
    const W = cv.width; ctx.clearRect(0, 0, W, W); ctx.strokeStyle = 'rgba(128,128,140,.25)'; ctx.lineWidth = 1;
    for (let i = 1; i < 5; i++) { ctx.beginPath(); ctx.moveTo(i * W / 5, 0); ctx.lineTo(i * W / 5, W); ctx.moveTo(0, i * W / 5); ctx.lineTo(W, i * W / 5); ctx.stroke(); }
    const col = { M: '#ededf0', R: '#ff5a5a', G: '#46d37a', B: '#4b8bff' }[ch];
    const ys = [0, ...pts(), 1]; ctx.strokeStyle = col; ctx.lineWidth = 3; ctx.beginPath();
    for (let x = 0; x <= W; x += 4) { const t = x / W * 5; const i = Math.min(4, Math.floor(t)); const f = t - i; const p0 = ys[Math.max(0, i - 1)], p1 = ys[i], p2 = ys[i + 1], p3 = ys[Math.min(5, i + 2)]; const y = 0.5 * ((2 * p1) + (-p0 + p2) * f + (2 * p0 - 5 * p1 + 4 * p2 - p3) * f * f + (-p0 + 3 * p1 - 3 * p2 + p3) * f * f * f); x === 0 ? ctx.moveTo(x, W - y * W) : ctx.lineTo(x, W - clamp(y, 0, 1) * W); }
    ctx.stroke(); ctx.fillStyle = col; pts().forEach((y, i) => { ctx.beginPath(); ctx.arc((i + 1) * W / 5, W - y * W, 9, 0, 7); ctx.fill(); });
  };
  let drag = -1;
  cv.onpointerdown = e => { const r = cv.getBoundingClientRect(); const x = (e.clientX - r.left) / r.width; drag = clamp(Math.round(x * 5) - 1, 0, 3); cv.setPointerCapture(e.pointerId); cv.onpointermove(e); };
  cv.onpointermove = e => { if (drag < 0) return; const r = cv.getBoundingClientRect(); const y = clamp(1 - (e.clientY - r.top) / r.height, 0, 1); item.controls['point' + ch + (drag + 1)] = +y.toFixed(3); draw(); requestRender(); };
  cv.onpointerup = () => { drag = -1; commit(); };
  cv.ondblclick = () => { [0, 1, 2, 3].forEach(i => item.controls['point' + ch + (i + 1)] = (i + 1) * 0.2); draw(); requestRender(); commit(); };
  box.querySelectorAll('[data-ch]').forEach(b => b.onclick = () => { ch = b.dataset.ch; box.querySelectorAll('[data-ch]').forEach(x => x.classList.toggle('on', x === b)); draw(); });
  draw(); return box;
}

// ===== Right panel =====
const ADV_KEYS = /^(blend|opacity|seed|mix|blendMode|backdrop|backgroundBlur|scatter|centerX|centerY)$/;
function popMenu(anchor, items) {
  $$('.popmenu.mini').forEach(m => m.remove());
  const r = anchor.getBoundingClientRect();
  const m = el(`<div class="popmenu mini" role="menu" style="top:${r.bottom + 6}px;right:${innerWidth - r.right}px"></div>`);
  items.forEach(([label, ic, fn, danger]) => { const b = el(`<button class="mi${danger ? ' danger' : ''}" role="menuitem">${icon(ic)}<span>${label}</span></button>`); b.onclick = () => { m.remove(); fn(); }; m.appendChild(b); });
  document.body.appendChild(m);
  setTimeout(() => document.addEventListener('pointerdown', function h(e) { if (!m.contains(e.target)) { m.remove(); document.removeEventListener('pointerdown', h); } }));
}
const Panels = {
  renderRight() {
    const rp = $('#rp'); rp.innerHTML = '';
    const ins = S.inspector;
    if (ins !== 'stack') { Tools.renderInspector(rp); $$('#floatbar .fb').forEach(b => b.classList.toggle('on', b.id === ins + 'Tool')); return; }
    $$('#floatbar .fb').forEach(b => b.classList.remove('on'));
    const sec = el(`<section class="rp-sec"><div class="sec-h"><span class="t">Effects</span><span class="n">${S.stack.length} / ${MAX_STACK}</span><span class="acts"><button class="iconbtn sm" id="remixStack" title="Remix (R)" aria-label="Remix effects">${icon('dice')}</button><button class="iconbtn sm" id="stackMenu" title="More" aria-label="More actions">${icon('more')}</button></span></div></section>`);
    rp.appendChild(sec);
    sec.querySelector('#remixStack').onclick = () => remix();
    sec.querySelector('#stackMenu').onclick = e => popMenu(e.currentTarget, [
      ['Remix effects', 'dice', remix],
      ['Show all', 'eye', () => { S.stack.forEach(i => i.visible = true); commit(); this.renderRight(); requestRender(); }],
      ['Remove all effects', 'trash', () => { S.stack = []; S.selected = null; commit(); this.renderRight(); Library.markActive(); requestRender(); }, true],
    ]);
    if (!S.stack.length) {
      const picks = (S.favorites.size ? [...S.favorites] : ['dither', 'halftone', 'ascii-glow', 'wave-lines']).filter(id => FX.byId[id]).slice(0, 4);
      const box = el(`<div class="empty"><p><b>No effects yet.</b> Pick one from the library on the left, or try one of these.</p><div class="quick"></div></div>`);
      picks.forEach(id => { const f = FX.byId[id]; const b = el(`<button><span>${f.name}</span></button>`); b.prepend(fxThumb(id)); b.onclick = () => addEffect(id); box.querySelector('.quick').appendChild(b); });
      sec.appendChild(box); return;
    }
    const list = el(`<div class="layers" role="list"></div>`);
    [...S.stack].reverse().forEach(it => {
      const idx = S.stack.indexOf(it); const fx = FX.byId[it.fxId];
      const row = el(`<div class="layer ${it.uid === S.selected ? 'sel' : ''} ${it.visible ? '' : 'off'}" role="listitem" tabindex="0" draggable="true" aria-label="${fx.name}"><span class="grip" aria-hidden="true">${icon('grip', 14)}</span><span class="t">${fx.name}${it.motion.enabled ? `<i class="mo" title="Motion on">${icon('motion', 12)}</i>` : ''}</span><button class="iconbtn sm vis" title="${it.visible ? 'Hide' : 'Show'}" aria-label="${it.visible ? 'Hide' : 'Show'} ${fx.name}">${icon(it.visible ? 'eye' : 'eyeOff', 15)}</button><button class="iconbtn sm del" title="Remove" aria-label="Remove ${fx.name}">${icon('x', 15)}</button></div>`);
      row.insertBefore(fxThumb(fx.id), row.querySelector('.t'));
      const pick = () => { S.selected = it.uid; this.renderRight(); Tools.layoutOverlay(); };
      row.onclick = e => { if (e.target.closest('button')) return; pick(); };
      row.onkeydown = e => { if (e.key === 'Enter') pick(); if (e.key === 'Delete' || e.key === 'Backspace') { e.stopPropagation(); removeItem(it.uid); } };
      row.querySelector('.vis').onclick = () => { it.visible = !it.visible; commit(); this.renderRight(); requestRender(); };
      row.querySelector('.del').onclick = () => removeItem(it.uid);
      row.ondragstart = e => { row.classList.add('drag'); e.dataTransfer.setData('text/plain', String(idx)); };
      row.ondragend = () => row.classList.remove('drag');
      row.ondragover = e => { e.preventDefault(); row.classList.add('over'); }; row.ondragleave = () => row.classList.remove('over');
      row.ondrop = e => { e.preventDefault(); const from = +e.dataTransfer.getData('text/plain'); const [m] = S.stack.splice(from, 1); S.stack.splice(idx, 0, m); commit(); this.renderRight(); requestRender(); };
      list.appendChild(row);
    });
    sec.appendChild(list);
    if (S.stack.length < MAX_STACK) { const add = el(`<button class="addrow">${icon('plus', 14)}<span>Add effect</span><kbd>/</kbd></button>`); add.onclick = () => { if (getComputedStyle($('#left')).display === 'none') { const r = add.getBoundingClientRect(); Graph.pickEffect(r.left, Math.max(10, r.top - 430), id => addEffect(id)); } else $('#fxSearch').focus(); }; sec.appendChild(add); }
    const it = selectedItem(); if (!it) return;
    const fx = FX.byId[it.fxId];
    const ps = el(`<section class="rp-sec props"></section>`); rp.appendChild(ps);
    const fav = S.favorites.has(fx.id);
    const hd = el(`<div class="fxhead"><div class="t"><b>${fx.name}</b><small>${fx.desc || fx.cat}</small></div><span class="acts"><button class="iconbtn sm ${fav ? 'starred' : ''}" title="${fav ? 'Remove from saved' : 'Save to library'}" aria-label="Save effect" aria-pressed="${fav}">${icon(fav ? 'starF' : 'star', 15)}</button><button class="iconbtn sm" title="Randomise settings" aria-label="Randomise settings">${icon('dice', 15)}</button><button class="iconbtn sm" title="Reset settings" aria-label="Reset settings">${icon('reset', 15)}</button></span></div>`);
    const [favB, rnd, rst] = hd.querySelectorAll('button');
    favB.onclick = () => { toggleFav(fx.id); this.renderRight(); };
    rnd.onclick = () => { randomizeControls(it, 0.6); commit(); this.renderRight(); requestRender(); };
    rst.onclick = () => { it.controls = { ...fx.defaults }; commit(); this.renderRight(); requestRender(); };
    ps.appendChild(hd);
    if (fx.motion) ps.appendChild(this.motionBox(it, fx));
    if (fx.ui === 'curve') ps.appendChild(curveEditor(it));
    const main = el('<div class="ctls"></div>'), adv = el('<div class="ctls adv"></div>');
    const moreBtn = el(`<button class="morebtn" aria-expanded="${!!S.ui.more}"><span>More settings</span><span class="c"></span>${icon('chev', 14)}</button>`);
    const draw = () => {
      main.innerHTML = ''; adv.innerHTML = '';
      const vis = visibleControls(fx, it.controls).filter(c => !(fx.ui === 'curve' && /^point/.test(c.key)));
      let shown = 0;
      vis.forEach(c => {
        const primary = !ADV_KEYS.test(c.key) && shown < 6; if (primary) shown++;
        (primary ? main : adv).appendChild(controlRow(c, it.controls[c.key], (v, final, rebuild) => { it.controls[c.key] = v; requestRender(); if (final) commit(); if (rebuild) draw(); Tools.layoutOverlay(); }));
      });
      const n = adv.children.length; moreBtn.style.display = n ? '' : 'none'; moreBtn.querySelector('.c').textContent = n;
      adv.classList.toggle('open', !!S.ui.more); moreBtn.classList.toggle('open', !!S.ui.more);
    };
    moreBtn.onclick = () => { S.ui.more = !S.ui.more; moreBtn.setAttribute('aria-expanded', S.ui.more); draw(); };
    draw(); ps.append(main, moreBtn, adv);
  },
  motionBox(it, fx, rerender) {
    rerender = rerender || (() => this.renderRight());
    const presets = motionPresets(fx);
    const cur = it.motion.enabled ? it.motion.preset : 'off';
    const box = el(`<div class="motion"><div class="ctl seg-row stacked"><label>${icon('motion', 14)} Motion</label><div class="segc" role="radiogroup" aria-label="Motion">${['off', ...presets].map(p => `<button role="radio" data-p="${p}" aria-checked="${cur === p}" class="${cur === p ? 'on' : ''}" title="${p === 'off' ? 'No motion' : MOTION_INFO[p].hint}">${p === 'off' ? 'Off' : MOTION_INFO[p].label}</button>`).join('')}</div></div></div>`);
    box.querySelectorAll('button').forEach(b => b.onclick = () => {
      const p = b.dataset.p; if (p === 'off') it.motion.enabled = false; else { it.motion.enabled = true; it.motion.preset = p; }
      it._mstate = null; commit(); rerender(); requestRender(); $('#vidbar').classList.toggle('hidden', !(S.src?.kind === 'video' || S.src?.gen?.anim || anyMotion()));
    });
    if (it.motion.enabled) {
      box.appendChild(controlRow({ type: 'range', label: 'Speed', min: 0, max: 3, step: 0.05 }, it.motion.speed, (v, f) => { it.motion.speed = v; if (f) commit(); }));
      box.appendChild(controlRow({ type: 'range', label: 'Intensity', min: 0, max: 2, step: 0.05 }, it.motion.intensity, (v, f) => { it.motion.intensity = v; if (f) commit(); }));
    }
    return box;
  },
};
function randomizeControls(it, amt) {
  const fx = FX.byId[it.fxId];
  for (const c of fx.controls) {
    if (/^(blend|opacity|mix|strength|seed)$/.test(c.key)) continue;
    if (c.type === 'range') { const span = (c.max - c.min) * amt * 0.5; it.controls[c.key] = +clamp(Math.round((fx.defaults[c.key] + (Math.random() * 2 - 1) * span) / c.step) * c.step, c.min, c.max).toFixed(4); }
    else if (c.type === 'modes' && Math.random() < 0.35 && !/^(charset|creature)$/.test(c.key)) it.controls[c.key] = Math.floor(Math.random() * c.options.length);
    else if (c.type === 'color' && Math.random() < 0.3) it.controls[c.key] = '#' + Math.floor(Math.random() * 0xffffff).toString(16).padStart(6, '0');
  }
}
const REMIX_POOL = FX.list.filter(f => !['curve', 'color-adjust', 'sharpen', 'vignette', 'blur', 'noise', 'lenticular', 'double-exposure', 'echo', 'slit-scan', 'xray-scan'].includes(f.id));
function remix() {
  const n = 1 + Math.floor(Math.random() * 2.4);
  S.stack = [];
  const finishers = ['vignette', 'noise', 'bloom', 'halation', 'scanlines', 'light-leak', 'cinematic', 'chromatic'];
  for (let i = 0; i < n; i++) { const f = REMIX_POOL[Math.floor(Math.random() * REMIX_POOL.length)]; const it = newItem(f.id); randomizeControls(it, 0.35); S.stack.push(it); }
  if (Math.random() < 0.5 && S.stack.length < MAX_STACK) S.stack.push(newItem(finishers[Math.floor(Math.random() * finishers.length)]));
  S.selected = S.stack[0].uid; S.inspector = 'stack';
  commit(); Panels.renderRight(); Library.markActive(); requestRender();
  toast('Remixed: ' + S.stack.map(i => FX.byId[i.fxId].name).join(' + '));
}
