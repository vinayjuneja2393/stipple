// Stipple render engine — WebGL2. Source → crop/fit → effect stack (multi-pass,
// ping-pong targets, feedback history) → composite (adjustments, masks, layers,
// compare) → canvas. Also renders node graphs and splat (vertex-driven) effects.
const COMPOSITE_FS = `
uniform sampler2D u_base;        // cropped source, for masks and compare
uniform sampler2D u_overlay;     // text/shape layers drawn above effects (premultiplied)
uniform float u_hasOverlay;
uniform vec4 u_adjA;  // brightness, contrast, saturation, hue(-1..1)
uniform vec4 u_adjB;  // grayscale, sepia, invert, vignette
uniform vec4 u_adjC;  // noise, grain, blur, glow
uniform float u_adjTemp; uniform float u_adjTint; uniform float u_adjFade; uniform float u_adjSharp;
uniform int u_maskCount; uniform vec4 u_masks[8]; uniform vec4 u_maskMeta[8];
uniform float u_compare;
void main(){
  vec2 uv = v_uv;
  vec3 c = texture(u_texture, uv).rgb;
  float blurA = u_adjC.z;
  if (blurA > 0.001) c = mix(c, discBlur(u_texture, uv, 1.0 + blurA*14.0*scaleK()), clamp(blurA*1.5, 0.0, 1.0));
  if (u_adjSharp > 0.001){ vec3 b = boxBlur(u_texture, uv, 2.0*scaleK()); c = clamp(c + (c - b)*u_adjSharp*2.5, 0.0, 1.0); }
  float glowA = u_adjC.w;
  if (glowA > 0.001){ vec3 g = discBlur(u_texture, uv, (4.0 + glowA*22.0)*scaleK()); c = clamp(c + max(g - 0.55, 0.0)*glowA*2.2, 0.0, 1.0); }
  c *= u_adjA.x;
  c = (c - 0.5)*u_adjA.y + 0.5;
  c = mix(vec3(luma(c)), c, u_adjA.z);
  if (abs(u_adjA.w) > 0.001) c = hueShift(clamp(c,0.,1.), u_adjA.w*0.5);
  c += vec3(u_adjTemp*0.08, u_adjTint*-0.05 + u_adjTemp*0.01, -u_adjTemp*0.08);
  c = mix(c, vec3(luma(c)), u_adjB.x);
  vec3 sep = vec3(dot(c, vec3(.393,.769,.189)), dot(c, vec3(.349,.686,.168)), dot(c, vec3(.272,.534,.131)));
  c = mix(c, sep, u_adjB.y);
  c = mix(c, 1.0 - c, u_adjB.z);
  c = mix(c, vec3(0.5) + (c-0.5)*0.75 + 0.06, u_adjFade);
  float vig = smoothstep(0.85, 0.2, length((uv - 0.5) * vec2(1.0, 1.0)));
  c *= mix(1.0, vig, u_adjB.w);
  vec2 px = gl_FragCoord.xy;
  c += (hash(px + fract(u_time)*137.0) - 0.5) * u_adjC.x * 0.35;
  c += (hash(floor(px/2.0)*1.7 + fract(u_time*0.73)*59.0) - 0.5) * u_adjC.y * 0.22;
  c = clamp(c, 0.0, 1.0);
  vec3 base = texture(u_base, uv).rgb;
  if (u_maskCount > 0){
    float cover = 0.0; vec2 asp = aspectVec();
    for (int i = 0; i < 8; i++){
      if (i >= u_maskCount) break;
      vec4 box = u_masks[i]; vec4 meta = u_maskMeta[i];
      vec2 half_ = max(box.zw * asp * 0.5, vec2(0.0001));
      float shortS = min(half_.x, half_.y);
      vec2 d = rot(meta.x) * ((uv - box.xy) * asp);
      float dist = meta.y < 0.5 ? (length(d / half_) - 1.0) * shortS : sdRoundBox(d, half_, clamp(meta.w, 0.0, 1.0) * shortS);
      float f = max(abs(meta.z) * 0.25 * shortS, 0.0008);
      float cv = 1.0 - smoothstep(-f, f, dist);
      if (meta.z < 0.0) cv = 1.0 - cv;
      cover = max(cover, cv);
    }
    c = mix(base, c, cover);
  }
  if (u_hasOverlay > 0.5){ vec4 o = texture(u_overlay, uv); c = c * (1.0 - o.a) + o.rgb; }
  if (u_compare > 0.0 && u_compare < 1.0){
    if (uv.x < u_compare) c = base;
    float lw = 1.5 / u_resolution.x;
    if (abs(uv.x - u_compare) < lw) c = vec3(1.0);
  }
  outColor = vec4(c, 1.0);
}`;
const COPY_FS = `void main(){ outColor = vec4(texture(u_texture, v_uv).rgb, 1.0); }`;
const LAYER_FS = `uniform sampler2D u_overlay; void main(){ vec3 c = texture(u_texture, v_uv).rgb; vec4 o = texture(u_overlay, v_uv); outColor = vec4(c*(1.0-o.a) + o.rgb, 1.0); }`;
const MEDIA_FS = `uniform float u_mediaAspect; void main(){ float fa = u_resolution.x/u_resolution.y; vec2 uv = v_uv - 0.5; if (u_mediaAspect > fa) uv.x *= fa/u_mediaAspect; else uv.y *= u_mediaAspect/fa; outColor = vec4(texture(u_texture, uv + 0.5).rgb, 1.0); }`;
const BLEND_FS = `uniform sampler2D u_layer; uniform sampler2D u_maskTex; uniform float u_mode; uniform float u_amount; uniform float u_hasMask;
void main(){ vec3 a = texture(u_texture, v_uv).rgb, b = texture(u_layer, v_uv).rgb; vec3 c = blendMode(a, b, u_mode); float k = u_amount; if (u_hasMask > 0.5) k *= luma(texture(u_maskTex, v_uv).rgb); outColor = vec4(mix(a, c, clamp(k,0.,1.)), 1.0); }`;

function hexToRgb(h) {
  h = String(h || '#000000').replace('#', '');
  if (h.length === 3) h = h.split('').map(x => x + x).join('');
  const n = parseInt(h.slice(0, 6), 16) || 0;
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
}

class Engine {
  constructor(canvas, opts = {}) {
    this.canvas = canvas;
    const gl = canvas.getContext('webgl2', { premultipliedAlpha: false, preserveDrawingBuffer: !!opts.preserve, antialias: false, alpha: false });
    if (!gl) throw new Error('WebGL2 is not supported in this browser.');
    this.gl = gl;
    this.maxSize = Math.min(gl.getParameter(gl.MAX_TEXTURE_SIZE), 8192);
    this.programs = new Map();
    this.broken = new Set();
    this.errors = {};
    this.targets = []; this.history = []; this.historyIdx = 0; this.historyReady = false;
    this.graphTargets = [];
    this.mediaTex = new Map();
    this.glyphCache = new Map(); this.glyphTex = null; this.glyphInfo = { cols: 1, rows: 1, count: 1 };
    this.overlayTex = null; this.preOverlayTex = null; this.hasOverlay = false; this.hasPreOverlay = false;
    this.secondaryTex = null; this.secondarySize = [1, 1];
    this.sourceTex = this.makeTex();
    this.blankTex = this.makeTex(); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([0, 0, 0, 255]));
    this.sourceSize = [1280, 720];
    this.crop = [0, 0, 1, 1];
    this.mouse = [-1e5, -1e5];
    this.timeOverride = null;
    this.t0 = performance.now();
    this.lastT = null; this.dt = 1;
    this.quad = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.quad);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    this.emptyVao = gl.createVertexArray();
    this.resize(1280, 720);
  }
  get time() { return this.timeOverride ?? (performance.now() - this.t0) / 1000; }
  makeTex() {
    const gl = this.gl, t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return t;
  }
  makeTarget(w, h) {
    const gl = this.gl, tex = this.makeTex();
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    const fb = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    return { tex, fb };
  }
  freeTargets(list) { list.forEach(t => { this.gl.deleteTexture(t.tex); this.gl.deleteFramebuffer(t.fb); }); }
  resize(w, h) {
    const k = Math.min(1, this.maxSize / Math.max(w, h, 1));
    w = Math.max(2, Math.round(w * k)); h = Math.max(2, Math.round(h * k));
    if (this.canvas.width === w && this.canvas.height === h && this.targets.length) return;
    this.canvas.width = w; this.canvas.height = h;
    this.freeTargets(this.targets); this.freeTargets(this.history); this.freeTargets(this.graphTargets);
    this.targets = [0, 1, 2, 3].map(() => this.makeTarget(w, h));
    this.history = [this.makeTarget(w, h), this.makeTarget(w, h)];
    this.graphTargets = [];
    this.historyReady = false;
  }
  get width() { return this.canvas.width; }
  get height() { return this.canvas.height; }
  uploadSource(el) {
    const gl = this.gl;
    gl.bindTexture(gl.TEXTURE_2D, this.sourceTex);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    try { gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, el); } catch (e) { /* video not ready */ }
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    const w = el.videoWidth || el.naturalWidth || el.width, h = el.videoHeight || el.naturalHeight || el.height;
    if (w && h) this.sourceSize = [w, h];
  }
  setSecondary(el) {
    const gl = this.gl;
    if (!el) { this.secondaryLoaded = false; return; }
    if (!this.secondaryTex) this.secondaryTex = this.makeTex();
    gl.bindTexture(gl.TEXTURE_2D, this.secondaryTex);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, el);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    this.secondarySize = [el.videoWidth || el.naturalWidth || el.width || 1, el.videoHeight || el.naturalHeight || el.height || 1];
    this.secondaryLoaded = true;
  }
  setOverlay(which, canvas) {
    const gl = this.gl;
    const key = which === 'pre' ? 'preOverlayTex' : 'overlayTex';
    const flag = which === 'pre' ? 'hasPreOverlay' : 'hasOverlay';
    if (!canvas) { this[flag] = false; return; }
    if (!this[key]) this[key] = this.makeTex();
    gl.bindTexture(gl.TEXTURE_2D, this[key]);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, canvas);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    this[flag] = true;
  }
  // Glyph atlas rasterised with Canvas 2D: white glyphs on black, 16 columns.
  useGlyphs(chars, font) {
    const key = chars + '|' + font;
    let g = this.glyphCache.get(key);
    if (!g) {
      const list = Array.from(chars), cols = 16, rows = Math.ceil(list.length / cols), cell = 64;
      const c = document.createElement('canvas'); c.width = cols * cell; c.height = rows * cell;
      const x = c.getContext('2d'); x.fillStyle = '#000'; x.fillRect(0, 0, c.width, c.height);
      x.fillStyle = '#fff'; x.textAlign = 'center'; x.textBaseline = 'middle';
      x.font = `${Math.round(cell * 0.82)}px ${font || 'ui-monospace, "SF Mono", Menlo, Consolas, monospace'}`;
      list.forEach((ch, i) => x.fillText(ch, (i % cols + 0.5) * cell, (Math.floor(i / cols) + 0.54) * cell));
      const gl = this.gl, tex = this.makeTex();
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c);
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      g = { tex, cols, rows, count: list.length };
      this.glyphCache.set(key, g);
    }
    this.glyphTex = g.tex; this.glyphInfo = g;
  }
  compile(type, src) {
    const gl = this.gl, s = gl.createShader(type);
    gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) { const log = gl.getShaderInfoLog(s); gl.deleteShader(s); throw new Error(log); }
    return s;
  }
  link(vs, fs) {
    const gl = this.gl, p = gl.createProgram();
    const a = this.compile(gl.VERTEX_SHADER, vs), b = this.compile(gl.FRAGMENT_SHADER, fs);
    gl.attachShader(p, a); gl.attachShader(p, b); gl.bindAttribLocation(p, 0, 'a_position'); gl.linkProgram(p);
    gl.deleteShader(a); gl.deleteShader(b);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
    return { p, locs: new Map() };
  }
  program(fs, vs) {
    const key = (vs || '') + '\u0000' + fs;
    let pr = this.programs.get(key);
    if (!pr) { pr = this.link(vs || VERT_SRC, vs ? fs : GLSL_HEADER + GLSL_LIB + fs); this.programs.set(key, pr); }
    return pr;
  }
  loc(pr, name) {
    if (!pr.locs.has(name)) pr.locs.set(name, this.gl.getUniformLocation(pr.p, name));
    return pr.locs.get(name);
  }
  setU(pr, name, v) {
    const l = this.loc(pr, name); if (l === null) return;
    const gl = this.gl;
    if (typeof v === 'number') gl.uniform1f(l, v);
    else if (v.length === 2) gl.uniform2f(l, v[0], v[1]);
    else if (v.length === 3) gl.uniform3f(l, v[0], v[1], v[2]);
    else if (v.length === 4) gl.uniform4f(l, v[0], v[1], v[2], v[3]);
  }
  bindTex(pr, name, unit, tex) {
    const gl = this.gl, l = this.loc(pr, name);
    gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, tex);
    if (l !== null) gl.uniform1i(l, unit);
  }
  commonUniforms(pr, extra) {
    const gl = this.gl;
    this.setU(pr, 'u_resolution', [this.width, this.height]);
    this.setU(pr, 'u_time', this.time);
    this.setU(pr, 'u_dt', this.dt);
    this.setU(pr, 'u_mouse', this.mouse);
    this.setU(pr, 'u_imageLoaded', this.secondaryLoaded ? 1 : 0);
    this.setU(pr, 'u_imageRes', this.secondarySize);
    this.setU(pr, 'u_glyphGrid', [this.glyphInfo.cols, this.glyphInfo.rows]);
    this.setU(pr, 'u_glyphCount', this.glyphInfo.count);
    this.setU(pr, 'u_historyReady', this.historyReady ? 1 : 0);
    const hist = this.historyReady ? this.history[this.historyIdx].tex : this.blankTex;
    this.bindTex(pr, 'u_history', 1, hist);
    this.bindTex(pr, 'u_image', 2, this.secondaryLoaded ? this.secondaryTex : (extra && extra.input) || this.sourceTex);
    this.bindTex(pr, 'u_glyphs', 3, this.glyphTex || this.blankTex);
    this.bindTex(pr, 'u_input', 4, (extra && extra.input) || this.blankTex);
    gl.activeTexture(gl.TEXTURE0);
  }
  drawQuad(pr) {
    const gl = this.gl;
    gl.bindBuffer(gl.ARRAY_BUFFER, this.quad);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }
  // Draw a fragment program reading `tex` into framebuffer `fb` (null = canvas).
  pass(fs, tex, fb, uniforms, opts = {}) {
    const gl = this.gl, pr = this.program(fs);
    gl.useProgram(pr.p);
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
    gl.viewport(0, 0, this.width, this.height);
    this.bindTex(pr, 'u_texture', 0, tex);
    this.commonUniforms(pr, opts);
    this.setU(pr, 'u_crop', opts.crop || [0, 0, 1, 1]);
    this.setU(pr, 'u_pass', opts.pass || 0);
    this.setU(pr, 'u_clock', opts.clock || 0);
    if (uniforms) for (const k in uniforms) {
      const v = uniforms[k];
      if (v && v.tex) this.bindTex(pr, k, v.unit, v.tex); else this.setU(pr, k, v);
    }
    this.drawQuad(pr);
    return pr;
  }
  freeTarget(...exclude) { return this.targets.slice(1).find(t => !exclude.includes(t.tex)); }
  effectUniforms(fx, controls) {
    const u = {};
    for (const c of fx.controls) {
      const v = controls[c.key];
      if (c.type === 'color') u['u_' + c.key] = hexToRgb(v);
      else if (c.type === 'toggle') u['u_' + c.key] = v ? 1 : 0;
      else if (c.type === 'range' || c.type === 'modes') u['u_' + c.key] = Number(v) || 0;
    }
    return u;
  }
  applyEffect(fx, controls, input, clock, index) {
    const gl = this.gl;
    if (this.broken.has(fx.id)) return input;
    try {
      if (fx.glyphs) { const g = fx.glyphs(controls); this.useGlyphs(g.chars, g.font); }
      const u = this.effectUniforms(fx, controls);
      if (fx.hud) u.u_hud = { tex: this.drawHud(fx, controls), unit: 5 };
      u.u_seedIndex = index || 0;
      if (fx.splat) {
        const out = this.freeTarget(input);
        this.drawSplat(fx, controls, u, input, out.fb, clock);
        return out.tex;
      }
      const passes = fx.passes || [fx.fs];
      let cur = input;
      passes.forEach((fs, i) => {
        const out = this.freeTarget(cur, input);
        this.pass(fs, cur, out.fb, u, { input, pass: i, clock });
        cur = out.tex;
      });
      return cur;
    } catch (e) {
      this.broken.add(fx.id); this.errors[fx.id] = String(e.message || e);
      console.error(`Stipple: effect "${fx.id}" failed`, e);
      return input;
    }
  }
  // Per-effect HUD (text, markers) drawn with Canvas 2D, uploaded as u_hud (premultiplied).
  drawHud(fx, controls) {
    const w = this.width, h = this.height;
    if (!this.hudCanvas) { this.hudCanvas = document.createElement('canvas'); this.hudTex = this.makeTex(); }
    const key = fx.id + w + 'x' + h + JSON.stringify(controls) + (fx.hudLive ? Math.floor(this.time) : '');
    if (this.hudKey !== key) {
      this.hudKey = key;
      const c = this.hudCanvas; c.width = w; c.height = h;
      const x = c.getContext('2d'); x.clearRect(0, 0, w, h);
      fx.hud(x, controls, w, h, this.time);
      const gl = this.gl;
      gl.bindTexture(gl.TEXTURE_2D, this.hudTex);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    }
    return this.hudTex;
  }
  drawSplat(fx, controls, u, input, fb, clock) {
    const gl = this.gl, sp = fx.splat;
    const head = '#version 300 es\nprecision highp float;\nprecision highp int;\n' + GLSL_UNIFORMS + 'uniform float u_count;\n';
    const key = 'splat:' + fx.id;
    let pr = this.programs.get(key);
    if (!pr) {
      const declare = fx.controls.filter(c => c.type !== 'image' && c.type !== 'text').map(c => `uniform ${c.type === 'color' ? 'vec3' : 'float'} u_${c.key};`).join('\n') + '\nuniform float u_seedIndex;\n';
      pr = this.link(head + declare + GLSL_LIB + sp.vs, head + declare + GLSL_LIB + 'out vec4 outColor;\n' + sp.fs);
      this.programs.set(key, pr);
    }
    // background first
    const bg = sp.bg ? sp.bg(controls) : 'copy';
    if (bg === 'copy') this.pass(COPY_FS, input, fb);
    else { gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.viewport(0, 0, this.width, this.height); const c = hexToRgb(bg); gl.clearColor(c[0], c[1], c[2], 1); gl.clear(gl.COLOR_BUFFER_BIT); }
    gl.useProgram(pr.p);
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
    gl.viewport(0, 0, this.width, this.height);
    this.bindTex(pr, 'u_texture', 0, input);
    this.setU(pr, 'u_resolution', [this.width, this.height]);
    this.setU(pr, 'u_time', this.time);
    this.setU(pr, 'u_clock', clock || 0);
    this.setU(pr, 'u_mouse', this.mouse);
    for (const k in u) this.setU(pr, k, u[k]);
    const count = Math.max(1, Math.min(2_000_000, Math.round(sp.count(controls, this.width, this.height))));
    this.setU(pr, 'u_count', count);
    gl.bindVertexArray(this.emptyVao);
    gl.enable(gl.BLEND);
    if (sp.additive) gl.blendFunc(gl.ONE, gl.ONE); else gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.drawArrays(sp.mode === 'lines' ? gl.LINES : sp.mode === 'tris' ? gl.TRIANGLES : gl.POINTS, 0, count);
    gl.disable(gl.BLEND);
    gl.bindVertexArray(null);
  }
  tick() {
    const t = this.time;
    this.dt = this.lastT === null ? 1 : Math.min(4, Math.max(0.25, (t - this.lastT) * 60));
    this.lastT = t;
  }
  // Source → target 0 (cropped, with "under effects" layers baked in)
  drawSource(crop) {
    this.pass(COPY_FS, this.sourceTex, this.targets[0].fb, null, { crop });
    if (this.hasPreOverlay) {
      const t = this.targets[3];
      this.pass(LAYER_FS, this.targets[0].tex, t.fb, { u_overlay: { tex: this.preOverlayTex, unit: 5 } });
      this.pass(COPY_FS, t.tex, this.targets[0].fb);
    }
    return this.targets[0].tex;
  }
  // stack: [{fx, controls, clock}]
  render(stack, comp = {}, fb = null) {
    this.tick();
    const base = this.drawSource(comp.crop || this.crop);
    let cur = base, needsHistory = false;
    stack.forEach((s, i) => { needsHistory = needsHistory || !!s.fx.history; cur = this.applyEffect(s.fx, s.controls, cur, s.clock, i); });
    if (needsHistory) this.keepHistory(cur); else this.historyReady = false;
    this.composite(cur, base, comp, fb);
  }
  keepHistory(tex) {
    const next = this.history[1 - this.historyIdx];
    this.pass(COPY_FS, tex, next.fb);
    this.historyIdx = 1 - this.historyIdx; this.historyReady = true;
  }
  composite(tex, base, comp, fb = null) {
    const a = comp.adjust || {};
    const masks = (comp.masks || []).filter(m => !m.hidden).slice(0, 8);
    const u = {
      u_base: { tex: base, unit: 6 },
      u_overlay: { tex: this.hasOverlay ? this.overlayTex : this.blankTex, unit: 7 },
      u_hasOverlay: this.hasOverlay && comp.layers !== false ? 1 : 0,
      u_adjA: [(a.brightness ?? 100) / 100, (a.contrast ?? 100) / 100, (a.saturation ?? 100) / 100, (a.hue ?? 0) / 180],
      u_adjB: [(a.grayscale ?? 0) / 100, (a.sepia ?? 0) / 100, (a.invert ?? 0) / 100, (a.vignette ?? 0) / 100],
      u_adjC: [(a.noise ?? 0) / 100, (a.grain ?? 0) / 100, (a.blur ?? 0) / 100, (a.glow ?? 0) / 100],
      u_adjTemp: (a.temperature ?? 0) / 100, u_adjTint: (a.tint ?? 0) / 100, u_adjFade: (a.fade ?? 0) / 100, u_adjSharp: (a.sharpen ?? 0) / 100,
      u_compare: comp.compare ?? -1,
    };
    const pr = this.pass(COMPOSITE_FS, tex, fb, u);
    const gl = this.gl;
    gl.useProgram(pr.p);
    gl.uniform1i(this.loc(pr, 'u_maskCount'), masks.length);
    if (masks.length) {
      const box = [], meta = [];
      masks.forEach(m => {
        box.push(m.x, 1 - m.y, m.w, m.h);
        meta.push(-(m.rotation || 0) * Math.PI / 180, m.shape === 'rect' ? 1 : 0, Math.max(0.0001, (m.feather ?? 20) / 100) * (m.invert ? -1 : 1), (m.radius || 0) / 100);
      });
      while (box.length < 32) { box.push(0, 0, 0, 0); meta.push(0, 0, 0, 0); }
      gl.uniform4fv(this.loc(pr, 'u_masks[0]'), new Float32Array(box));
      gl.uniform4fv(this.loc(pr, 'u_maskMeta[0]'), new Float32Array(meta));
      this.drawQuad(pr);
    }
  }
  // ---- Node graph ----
  graphTarget(i) { while (this.graphTargets.length <= i) this.graphTargets.push(this.makeTarget(this.width, this.height)); return this.graphTargets[i]; }
  setMedia(id, el) {
    const gl = this.gl; let m = this.mediaTex.get(id);
    if (!m) { m = { tex: this.makeTex(), w: 1, h: 1 }; this.mediaTex.set(id, m); }
    gl.bindTexture(gl.TEXTURE_2D, m.tex); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    try { gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, el); } catch (e) {}
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    m.w = el.videoWidth || el.naturalWidth || el.width || 1; m.h = el.videoHeight || el.naturalHeight || el.height || 1;
  }
  // ops: [{op:'source'|'media'|'effect'|'blend'|'empty', out, in, a, b, mask, id, fx, controls, clock, mode, amount}]
  renderGraph(ops, result, comp = {}, fb = null) {
    this.tick();
    const base = this.drawSource(comp.crop || this.crop);
    let needsHistory = false;
    const gl = this.gl;
    for (const o of ops) {
      const t = this.graphTarget(o.out);
      if (o.op === 'source') this.pass(COPY_FS, base, t.fb);
      else if (o.op === 'empty') { gl.bindFramebuffer(gl.FRAMEBUFFER, t.fb); gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT); }
      else if (o.op === 'media') {
        const m = this.mediaTex.get(o.id);
        if (!m) { gl.bindFramebuffer(gl.FRAMEBUFFER, t.fb); gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT); }
        else this.pass(MEDIA_FS, m.tex, t.fb, { u_mediaAspect: m.w / m.h });
      } else if (o.op === 'effect') {
        const src = this.graphTarget(o.in).tex;
        if (!o.fx) { this.pass(COPY_FS, src, t.fb); continue; }
        needsHistory = needsHistory || !!o.fx.history;
        // copy src into ping-pong target 0 space to keep graph targets intact
        const out = this.applyEffect(o.fx, o.controls, src, o.clock, o.index || 0);
        this.pass(COPY_FS, out, t.fb);
      } else if (o.op === 'blend') {
        this.pass(BLEND_FS, this.graphTarget(o.a).tex, t.fb, {
          u_layer: { tex: this.graphTarget(o.b).tex, unit: 5 },
          u_maskTex: { tex: o.mask >= 0 ? this.graphTarget(o.mask).tex : this.blankTex, unit: 6 },
          u_mode: o.mode || 0, u_amount: o.amount ?? 1, u_hasMask: o.mask >= 0 ? 1 : 0,
        });
      }
    }
    const res = result >= 0 ? this.graphTarget(result).tex : base;
    if (needsHistory) this.keepHistory(res); else this.historyReady = false;
    this.composite(res, base, comp, fb);
  }
  // Draw an arbitrary generator fragment shader (backgrounds, hypnotic preview) straight to canvas.
  generate(fs, uniforms, fb = null) { this.tick(); this.pass(fs, this.blankTex, fb, uniforms); }
  readPixels() {
    const gl = this.gl, w = this.width, h = this.height, px = new Uint8Array(w * h * 4);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, px);
    return px;
  }
  destroy() { const ext = this.gl.getExtension('WEBGL_lose_context'); ext && ext.loseContext(); }
}
