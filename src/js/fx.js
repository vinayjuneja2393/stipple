// Effect registry. Controls are compact tuples:
//   range  [key, label, min, max, step, default]
//   modes  [key, label, ['A','B'], defaultIndex]
//   color  [key, label, '#rrggbb']
//   toggle [key, label, true|false]
//   image  [key, label, 'image']
// Every control becomes a uniform u_<key> (float, or vec3 for colours).
const CATEGORIES = ['Basic', 'Blur', 'Dither', 'ASCII', 'Pixel', 'Halftone', 'Color', 'Light', 'Print', 'Artistic', 'Distort', '3D', 'Glitch', 'Retro', 'Texture', 'Premium'];
const FX = { list: [], byId: {} };

function parseControl(t0) {
  const when = t0.find((x, i) => i > 1 && x && typeof x === 'object' && !Array.isArray(x));
  const t = when ? t0.filter(x => x !== when) : t0;
  const c = parseControl0(t);
  if (when) c.when = when;
  return c;
}
function parseControl0(t) {
  const [key, label] = t;
  if (Array.isArray(t[2])) return { key, label, type: 'modes', options: t[2], def: t[3] ?? 0 };
  if (t[2] === 'image') return { key, label, type: 'image', def: null };
  if (t[2] === 'text') return { key, label, type: 'text', def: t[3] ?? '' };
  if (typeof t[2] === 'string' && t[2][0] === '#') return { key, label, type: 'color', def: t[2] };
  if (typeof t[2] === 'boolean') return { key, label, type: 'toggle', def: t[2] };
  return { key, label, type: 'range', min: t[2], max: t[3], step: t[4], def: t[5] };
}
function declareUniforms(controls) {
  return controls.filter(c => c.type !== 'image' && c.type !== 'text').map(c => `uniform ${c.type === 'color' ? 'vec3' : 'float'} u_${c.key};`).join('\n') + '\nuniform float u_seedIndex;\n';
}
// def({id, name, cat, c:[...], fs | passes:[...], motion, glyphs, history, splat, desc, tags})
function def(o) {
  const controls = (o.c || []).map(parseControl);
  const decl = declareUniforms(controls);
  const fx = {
    id: o.id, name: o.name, cat: o.cat, desc: o.desc || '', controls,
    defaults: Object.fromEntries(controls.map(c => [c.key, c.def])),
    motion: o.motion ? normalizeMotion(o.motion) : null,
    glyphs: o.glyphs || null, history: !!o.history, splat: o.splat || null, isNew: !!o.isNew,
    handles: o.handles || null, presets: o.presets || null, ui: o.ui || null, hud: o.hud || null, hudLive: !!o.hudLive,
  };
  if (o.passes) fx.passes = o.passes.map(p => decl + p);
  else if (o.fs) fx.fs = decl + o.fs;
  FX.list.push(fx); FX.byId[fx.id] = fx;
  return fx;
}
// Derive one effect from another with different defaults (same shader).
function variant(baseId, o) {
  const b = FX.byId[baseId];
  const fx = { ...b, id: o.id, name: o.name, cat: o.cat || b.cat, desc: o.desc || b.desc, defaults: { ...b.defaults, ...(o.set || {}) }, motion: o.motion === false ? null : (o.motion ? normalizeMotion(o.motion) : b.motion), isNew: !!o.isNew };
  if (o.hide) fx.controls = b.controls.filter(c => !o.hide.includes(c.key));
  FX.list.push(fx); FX.byId[fx.id] = fx;
  return fx;
}
function normalizeMotion(m) {
  // m: {def:'breathe', swell:[[key, swing]], flow:[[key, swing, period]], clock:true}
  return { def: m.def || (m.swell ? 'breathe' : 'flow'), swell: (m.swell || []).map(([key, swing, toward]) => ({ key, swing, toward: toward ?? 1 })), flow: (m.flow || []).map(([key, swing, period]) => ({ key, swing, period: period || 0 })), clock: !!m.clock };
}
function motionPresets(fx) {
  if (!fx.motion) return [];
  const out = [];
  if (fx.motion.swell.length) out.push('breathe', 'pulse');
  if (fx.motion.flow.length || fx.motion.clock) out.push('flow');
  if (!out.length) out.push('flow');
  return out;
}
const MOTION_INFO = {
  breathe: { label: 'Breathe', hint: 'Slowly swells and settles back', freq: 0.2 },
  pulse: { label: 'Pulse', hint: 'A steady, soft heartbeat', freq: 0.75 },
  flow: { label: 'Flow', hint: 'Drifts and turns without stopping', freq: 0.07 },
};
// Motion evaluation: returns animated control values and a clock for time-driven shaders.
// state: per stack item {t, clock}; loopSeconds quantises frequencies so exports loop seamlessly.
function evalMotion(fx, item, dt, loopSeconds, absTime) {
  const ctrl = { ...fx.defaults, ...item.controls };
  const m = item.motion;
  if (!fx.motion || !m || !m.enabled) return { controls: ctrl, clock: 0 };
  const presets = motionPresets(fx);
  const preset = presets.includes(m.preset) ? m.preset : (presets.includes(fx.motion.def) ? fx.motion.def : presets[0]);
  const speed = Math.max(0, m.speed ?? 1), inten = Math.max(0, m.intensity ?? 1);
  const st = item._mstate || (item._mstate = { t: 0, clock: 0 });
  if (loopSeconds) { st.t = absTime * speed; st.clock = absTime * speed; }
  else { st.t += dt * speed; st.clock += dt * speed; }
  let f = MOTION_INFO[preset].freq;
  if (loopSeconds) f = Math.max(1, Math.round(f * speed * loopSeconds)) / (loopSeconds * Math.max(speed, 1e-4));
  const phase = st.t * f;
  const range = c => c && c.type === 'range' ? c : null;
  const byKey = k => fx.controls.find(c => c.key === k);
  if (preset !== 'flow') {
    const p = phase - Math.floor(phase);
    const wave = preset === 'breathe' ? (1 - Math.cos(p * Math.PI * 2)) / 2 : (p < 0.3 ? (1 - Math.cos(Math.PI * p / 0.3)) / 2 : (1 + Math.cos(Math.PI * (p - 0.3) / 0.7)) / 2);
    for (const s of fx.motion.swell) {
      const c = range(byKey(s.key)); if (!c) continue;
      const span = (c.max - c.min) * Math.min(1, s.swing * inten * (preset === 'pulse' ? 0.7 : 1));
      const base = Number(ctrl[s.key]);
      let v = s.toward > 0 ? base + span * wave : base - span * wave;
      if (v > c.max) v = c.max - (v - c.max) * 0; if (v < c.min) v = c.min;
      ctrl[s.key] = Math.min(c.max, Math.max(c.min, v));
    }
  } else {
    fx.motion.flow.forEach((s, i) => {
      const c = range(byKey(s.key)); if (!c) return;
      const span = c.max - c.min;
      if (s.period) { // wrapping drift
        let v = Number(ctrl[s.key]) - c.min + st.t * inten * span / s.period;
        if (loopSeconds) v = Number(ctrl[s.key]) - c.min + absTime * span * Math.max(1, Math.round(speed * inten * loopSeconds / s.period)) / loopSeconds;
        ctrl[s.key] = c.min + ((v % span) + span) % span;
      } else {
        const amp = span * Math.min(0.5, s.swing * inten);
        const w = 0.7 * Math.sin(Math.PI * 2 * (phase + 0.37 * i)) + 0.3 * Math.sin(Math.PI * 2 * (2 * phase + 0.61 * i) + 0.9);
        ctrl[s.key] = Math.min(c.max, Math.max(c.min, Number(ctrl[s.key]) + amp * w));
      }
    });
  }
  return { controls: ctrl, clock: fx.motion.clock ? st.clock : 0 };
}
