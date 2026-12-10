// ---------- PRINT ----------
def({ id: 'photocopy', name: 'Photocopy', cat: 'Print', desc: 'Harsh high-contrast photocopy.',
  c: [['threshold', 'Threshold', 0.1, 0.9, 0.01, 0.46], ['exposure', 'Exposure', 0.5, 1.8, 0.01, 0.85]],
  fs: `void main(){ vec3 c = tex(v_uv); float l = luma(c) * u_exposure;
  float local = luma(boxBlur(u_texture, v_uv, 10.0*scaleK())) * u_exposure;
  float v = l - local*0.35 + 0.18;
  float n = (fbm(gl_FragCoord.xy*0.08) - 0.5)*0.12 + (hash(gl_FragCoord.xy) - 0.5)*0.08;
  float o = smoothstep(u_threshold - 0.04, u_threshold + 0.04, v + n);
  vec3 r = mix(vec3(0.07), vec3(0.96, 0.95, 0.93), o);
  outColor = vec4(r, 1.0); }` });

def({ id: 'xerox', name: 'Xerox', cat: 'Print', desc: 'Grimy copier toner with streaks.',
  c: [['darkness', 'Darkness', 0, 1, 0.01, 0.58], ['noise', 'Noise', 0, 1, 0.01, 0.35], ['streak', 'Streaks', 0, 1, 0.01, 0.5]],
  fs: `void main(){ vec2 P = gl_FragCoord.xy; float l = luma(tex(v_uv));
  float toner = smoothstep(0.65 - u_darkness*0.4, 0.35 - u_darkness*0.3, l);
  toner += (hash(P) - 0.5) * u_noise * 0.6 + (fbm(P*0.03) - 0.5) * u_noise * 0.5;
  float st = pow(vnoise(vec2(P.x*0.08, 0.5)), 6.0) * u_streak * 1.5 + step(0.985, hash(vec2(floor(P.x/2.0), 1.0))) * u_streak * 0.5;
  toner = clamp(toner + st, 0.0, 1.0);
  vec3 r = mix(vec3(0.94, 0.93, 0.9), vec3(0.06), toner);
  outColor = vec4(r, 1.0); }` });

def({ id: 'risograph', name: 'Risograph', cat: 'Print', desc: 'Two or three spot-colour riso print.',
  c: [['separation', 'Separation', ['Tone split', 'Colour match', 'Single ink'], 0], ['color1', 'Ink 1', '#3255a4'], ['color2', 'Ink 2', '#ff48b0'], ['color3', 'Ink 3', '#ffe800'], ['ink3', 'Ink 3 amount', 0, 1, 0.01, 0], ['balance', 'Ink balance', -1, 1, 0.01, 0], ['screen', 'Screen', ['Dots', 'Grain', 'Lines'], 1], ['dotSize', 'Dot size', 2, 24, 0.5, 5], ['angle', 'Angle', 0, 1.57, 0.01, 0.785], ['misreg', 'Mis-reg', 0, 16, 0.5, 3], ['opacity', 'Ink density', 0.2, 1, 0.01, 0.92], ['contrast', 'Contrast', 0, 1, 0.01, 0.35], ['inkTexture', 'Ink texture', 0, 1, 0.01, 0.5], ['grain', 'Paper grain', 0, 1, 0.01, 0.35], ['paper', 'Paper', '#f4efe4']],
  motion: { def: 'breathe', swell: [['misreg', 0.2]] },
  fs: `float scr(vec2 P, float tone, float ang){ int s = int(u_screen + 0.5); float k = scaleK(); float cell = u_dotSize * k;
  if (s == 0){ vec2 q = rot(ang) * P / cell; vec2 f = fract(q) - 0.5; return 1.0 - smoothstep(-0.08, 0.08, length(f) - sqrt(tone)*0.62); }
  if (s == 1){ float th = hash(floor(P / max(1.0, k*1.2))) * 0.85 + 0.075; return step(th, tone); }
  vec2 q = rot(ang) * P / cell; return 1.0 - smoothstep(-0.1, 0.1, abs(fract(q.y) - 0.5) - tone*0.5); }
float inkTex(vec2 P){ return 1.0 - u_inkTexture * 0.35 * fbm(P*0.05) - u_inkTexture*0.15*hash(P); }
void main(){ vec2 P = gl_FragCoord.xy; float k = scaleK();
  vec2 off = vec2(u_misreg, -u_misreg*0.7) * k / u_resolution;
  vec3 c1 = contrastC(tex(v_uv + off), 1.0 + u_contrast); vec3 c2 = contrastC(tex(v_uv - off), 1.0 + u_contrast); vec3 c3 = contrastC(tex(v_uv + off.yx), 1.0 + u_contrast);
  int sep = int(u_separation + 0.5);
  float t1, t2, t3;
  if (sep == 0){ float l1 = luma(c1), l2 = luma(c2); t1 = clamp((1.0 - l1)*1.2 - 0.1 + u_balance*0.3, 0.0, 1.0); t2 = clamp(1.0 - abs(l2 - 0.45)*2.2 - u_balance*0.3, 0.0, 1.0) * 0.9; t3 = clamp(l2*1.2 - 0.3, 0.0, 1.0) * u_ink3; }
  else if (sep == 1){ vec3 cc = c1; t1 = clamp(1.0 - dot(cc, normalize(vec3(1.0) - u_color1 + 0.05)) * 0.9 + u_balance*0.2, 0.0, 1.0); t2 = clamp(1.0 - dot(c2, normalize(vec3(1.0) - u_color2 + 0.05)) * 0.9 - u_balance*0.2, 0.0, 1.0); t3 = clamp(1.0 - dot(c3, normalize(vec3(1.0) - u_color3 + 0.05)), 0.0, 1.0) * u_ink3; }
  else { t1 = clamp(1.0 - luma(c1), 0.0, 1.0); t2 = 0.0; t3 = 0.0; }
  vec3 r = u_paper;
  r *= mix(vec3(1.0), u_color1, scr(P, t1, u_angle) * u_opacity * inkTex(P));
  r *= mix(vec3(1.0), u_color2, scr(P + 3.0, t2, u_angle + 0.5) * u_opacity * inkTex(P + 7.0));
  r *= mix(vec3(1.0), u_color3, scr(P + 5.0, t3, u_angle + 1.0) * u_opacity * inkTex(P + 13.0));
  r *= 1.0 - (hash(P*0.7) - 0.5) * u_grain * 0.12 - fbm(P*0.02) * u_grain * 0.06;
  outColor = vec4(clamp(r,0.,1.), 1.0); }` });

def({ id: 'ink-bleed', name: 'Ink Bleed', cat: 'Print', desc: 'Ink soaking and feathering into paper.',
  c: [['bleed', 'Bleed', 1, 20, 1, 4], ['density', 'Density', 0, 1, 0.01, 1], ['spread', 'Spread', 0, 1, 0.01, 1], ['threshold', 'Threshold', 0, 1, 0.01, 0.55], ['inkColor', 'Ink Color', '#001a4d'], ['paper', 'Paper', '#f5f0e8']],
  motion: { def: 'breathe', swell: [['bleed', 0.25]] },
  passes: [
`void main(){ float s = u_bleed * 1.5 * scaleK(); vec2 n = (vec2(vnoise(gl_FragCoord.xy*0.05), vnoise(gl_FragCoord.xy*0.05 + 9.0)) - 0.5) * u_spread * s * 2.0 / u_resolution;
  float acc = 0.0, ws = 0.0; for (int i=-12;i<=12;i++){ float x = float(i)*max(1.0, s/4.0); float w = exp(-0.5*x*x/(s*s+0.01)); acc += (1.0 - luma(texture(u_texture, v_uv + n + vec2(x,0)/u_resolution).rgb))*w; ws += w; }
  outColor = vec4(vec3(acc/ws), 1.0); }`,
`void main(){ float s = u_bleed * 1.5 * scaleK(); outColor = vec4(gaussAxis(u_texture, v_uv, vec2(0,1), max(s, 0.5)), 1.0); }`,
`void main(){ float ink = tex(v_uv).r; float sharp = 1.0 - luma(texIn(v_uv));
  float t = 1.0 - u_threshold;
  float fibre = fbm(gl_FragCoord.xy * 0.06) * 0.25 + hash(gl_FragCoord.xy)*0.06;
  float m = smoothstep(t - 0.12, t + 0.05, ink + fibre*u_spread - 0.08) ;
  m = max(m, smoothstep(t - 0.05, t + 0.05, sharp));
  float dens = mix(0.55, 1.0, u_density) * (0.85 + 0.15*fbm(gl_FragCoord.xy*0.15));
  vec3 r = mix(u_paper, u_inkColor, m * dens);
  r = mix(r, u_inkColor * 1.2, smoothstep(0.0, 0.25, m) * (1.0 - smoothstep(0.25, 0.6, m)) * 0.3);
  outColor = vec4(clamp(r,0.,1.), 1.0); }`] });

def({ id: 'scatter-lofi', name: 'Scatter', cat: 'Print', desc: 'Image dissolves into scattered particles.',
  c: [['amount', 'Scatter', 0, 1, 0.01, 0.5], ['density', 'Density', 0.1, 1, 0.01, 0.6], ['size', 'Dot Size', 1, 8, 1, 2], ['shape', 'Shape', ['Circle', 'Glow', 'Diamond', 'Square', 'Ring', 'Star'], 0], ['direction', 'Direction', 0, 360, 1, 0], ['spread', 'Spread', 0, 180, 1, 180], ['gaps', 'Gaps', 0, 0.8, 0.01, 0], ['background', 'Background', '#000000']],
  motion: { def: 'flow', swell: [['amount', 0.3]], flow: [['direction', 0.15], ['amount', 0.15]] },
  splat: {
    count: (c, w, h) => { const k = Math.max(w, h) / 1000, st = Math.max(1, c.size * k * 1.6 / c.density); return Math.floor(w / st) * Math.floor(h / st); },
    bg: c => c.background,
    vs: `out vec3 v_col; out float v_alpha;
void main(){ float k = max(u_resolution.x, u_resolution.y)/1000.0; float st = max(1.0, u_size*k*1.6/u_density); float cols = floor(u_resolution.x/st);
  float id = float(gl_VertexID); vec2 cell = vec2(mod(id, cols), floor(id/cols)); vec2 px = (cell + 0.5)*st;
  vec3 c = texture(u_texture, px/u_resolution).rgb; float l = luma(c);
  float h = hash(cell), h2 = hash(cell + 3.1), h3 = hash(cell + 7.7);
  float ang = radians(u_direction) + (h2 - 0.5) * radians(u_spread) * 2.0;
  float dist = h*h * u_amount * 0.3 * max(u_resolution.x, u_resolution.y) * (0.25 + l);
  px += vec2(cos(ang), sin(ang)) * dist;
  v_alpha = step(u_gaps, h3);
  gl_Position = vec4(px/u_resolution*2.0 - 1.0, 0.0, 1.0);
  gl_PointSize = max(1.0, u_size * k * (0.7 + 0.8*l) * (u_shape > 0.5 && u_shape < 1.5 ? 2.5 : 1.0));
  v_col = c; }`,
    fs: `in vec3 v_col; in float v_alpha;
void main(){ vec2 p = gl_PointCoord - 0.5; int s = int(u_shape + 0.5); float d;
  if (s == 0) d = length(p) - 0.45; else if (s == 1) d = length(p) - 0.5; else if (s == 2) d = abs(p.x)+abs(p.y) - 0.48; else if (s == 3) d = max(abs(p.x),abs(p.y)) - 0.45; else if (s == 4) d = abs(length(p) - 0.33) - 0.1; else d = sdStar(p, 0.48, 5.0, 2.6);
  float a = (1.0 - smoothstep(-0.05, 0.02, d)) * v_alpha;
  if (s == 1) a = exp(-dot(p,p)*14.0) * v_alpha;
  if (a < 0.01) discard;
  outColor = vec4(v_col * a, a); }` } });

def({ id: 'moire', name: 'Moire', cat: 'Print', desc: 'Interfering line screens that shimmer.',
  c: [['frequency', 'Ruling', 0.3, 6, 0.01, 0.9], ['delta', 'Angle offset', 0, 0.35, 0.001, 0.05], ['toneShift', 'Tone drive', 0, 1.5, 0.01, 0.3], ['softness', 'Softness', 0, 1, 0.01, 0.5], ['ink', 'Ink', '#0b0b12'], ['paper', 'Paper', '#f2f2ea'], ['blend', 'Blend', 0, 1, 0.01, 1]],
  motion: { def: 'flow', swell: [['delta', 0.15]], flow: [['delta', 0.15], ['frequency', 0.05]] },
  fs: `void main(){ vec3 src = tex(v_uv); float l = luma(src); vec2 P = gl_FragCoord.xy / scaleK();
  float f = u_frequency * 0.25;
  float a = sin(dot(P, vec2(0.0, 1.0)) * f + l * u_toneShift * 6.0);
  float b = sin(dot(P, vec2(sin(u_delta), cos(u_delta))) * f * (1.0 + u_delta*0.3));
  float w = mix(0.02, 0.5, u_softness);
  float m = smoothstep(-w, w, a) * smoothstep(-w, w, b);
  float tone = mix(m, 1.0 - m, smoothstep(0.2, 0.8, l));
  vec3 r = mix(u_ink, u_paper, mix(tone, l, 0.25));
  outColor = vec4(mix(src, r, u_blend), 1.0); }` });

def({ id: 'misregister', name: 'Misregistration', cat: 'Print', desc: 'Offset print plates slipping out of register.',
  c: [['offset', 'Offset', 0, 24, 0.5, 8], ['rotation', 'Plate skew', 0, 0.06, 0.001, 0.014], ['plate1', 'Plate 1', '#e8362e'], ['plate2', 'Plate 2', '#1f4ed8'], ['plate3', 'Plate 3', '#f2c300'], ['plates', 'Plate count', 1, 3, 1, 3], ['ink', 'Ink density', 0, 1, 0.01, 0.85], ['paper', 'Paper', '#f6f2e6'], ['blend', 'Blend', 0, 1, 0.01, 1]],
  motion: { def: 'flow', swell: [['offset', 0.3]], flow: [['offset', 0.2], ['rotation', 0.15]] },
  fs: `vec2 plateUV(float i){ float a = u_rotation * (i - 1.0); vec2 o = vec2(cos(i*2.1), sin(i*2.1)) * u_offset * scaleK() / u_resolution; return rot(a) * (v_uv - 0.5) + 0.5 + o; }
void main(){ vec3 src = tex(v_uv); vec3 r = u_paper; int n = int(u_plates + 0.5);
  for (int i = 0; i < 3; i++){ if (i >= n) break; vec3 c = tex(plateUV(float(i)));
    vec3 pc = i == 0 ? u_plate1 : i == 1 ? u_plate2 : u_plate3;
    float amt = n == 1 ? 1.0 - luma(c) : clamp(1.0 - dot(c, normalize(vec3(1.0) - pc + 0.1)) * 1.05, 0.0, 1.0);
    r *= mix(vec3(1.0), pc, amt * u_ink); }
  outColor = vec4(mix(src, clamp(r,0.,1.), u_blend), 1.0); }` });

def({ id: 'threshold', name: 'Threshold', cat: 'Print', desc: 'Two-tone threshold with tints.',
  c: [['blackPoint', 'Black point', 0, 0.95, 0.01, 0.12], ['whitePoint', 'White point', 0.05, 1, 0.01, 0.88], ['gamma', 'Gamma', 0.2, 3, 0.01, 1], ['hardness', 'Cutover', 0, 1, 0.01, 0.85], ['tint', 'Highlight tint', '#ffffff'], ['shadowTint', 'Shadow tint', '#000000'], ['blend', 'Blend', 0, 1, 0.01, 1]],
  fs: `void main(){ vec3 src = tex(v_uv); float l = clamp((luma(src) - u_blackPoint) / max(u_whitePoint - u_blackPoint, 0.01), 0.0, 1.0); l = pow(l, 1.0/u_gamma);
  float w = mix(0.5, 0.005, u_hardness); float t = smoothstep(0.5 - w, 0.5 + w, l);
  outColor = vec4(mix(src, mix(u_shadowTint, u_tint, t), u_blend), 1.0); }` });

def({ id: 'bleach-stain', name: 'Bleach Stain', cat: 'Print', desc: 'Bleached blotches with tide-line edges.',
  c: [['coverage', 'Coverage', 0, 1, 0.01, 0.45], ['scale', 'Blotch scale', 0.5, 10, 0.1, 3.2], ['edge', 'Edge hardness', 0, 1, 0.01, 0.6], ['bleach', 'Bleached to', '#f6f1e2'], ['tideColor', 'Tide line', '#b8873f'], ['tide', 'Tide strength', 0, 1, 0.01, 0.5], ['seed', 'Pattern', 1, 12, 1, 3], ['blend', 'Blend', 0, 1, 0.01, 1]],
  motion: { def: 'flow', swell: [['coverage', 0.25]], flow: [['seed', 0.1], ['coverage', 0.12]] },
  fs: `void main(){ vec3 src = tex(v_uv); vec2 q = v_uv * aspectVec() * u_scale + u_seed * 3.7;
  float n = fbm(q) * 0.75 + fbm(q*3.0 + 5.0) * 0.25;
  float t = 1.0 - u_coverage * 0.8 - 0.1;
  float w = mix(0.12, 0.01, u_edge);
  float m = smoothstep(t - w, t + w, n);
  float tide = exp(-pow((n - t) / (w*2.0 + 0.01), 2.0)) * u_tide;
  vec3 bleached = mix(src, u_bleach, 0.85) * (0.95 + 0.05*fbm(q*8.0));
  vec3 r = mix(src, bleached, m);
  r = mix(r, r * u_tideColor * 1.3, tide * 0.8);
  outColor = vec4(mix(src, clamp(r,0.,1.), u_blend), 1.0); }` });

def({ id: 'linocut', name: 'Linocut', cat: 'Print', desc: 'Carved block print in layered inks.', isNew: true,
  c: [['smooth', 'Simplify', 0, 10, 0.1, 3], ['carve', 'Carving', 0, 1, 0.01, 0.55], ['lineWeight', 'Line weight', 0.5, 4, 0.05, 1.4], ['balance', 'Balance', -1, 1, 0.01, 0], ['ink1', 'Key ink', '#111a33'], ['ink2', 'Ink 2', '#24498c'], ['ink3', 'Ink 3', '#5b97c7'], ['ink4', 'Ink 4', '#b8d5e8'], ['paper', 'Paper', '#f3efe4'], ['halftone', 'Halftone', 0, 1, 0.01, 0.5], ['woodgrain', 'Wood grain', 0, 1, 0.01, 0.4], ['grain', 'Paper grain', 0, 1, 0.01, 0.4], ['blend', 'Blend', 0, 1, 0.01, 1]],
  fs: `void main(){ vec3 src = tex(v_uv); vec2 P = gl_FragCoord.xy; float k = scaleK();
  vec3 b = u_smooth > 0.1 ? discBlur(u_texture, v_uv, u_smooth*2.0*k) : src;
  float l = clamp(luma(b) + u_balance*0.25, 0.0, 1.0);
  vec2 g = sobel(u_texture, v_uv, u_lineWeight*k);
  float edge = smoothstep(0.15, 0.4, length(g));
  // carving: curved gouge strokes following the tone
  float stroke = sin((P.y + fbm(P*0.01)*40.0*k + l*30.0*k) / (3.0*k*u_lineWeight)) * 0.5 + 0.5;
  float level = l*4.0;
  float band = floor(level); float fr = fract(level);
  float carved = step(mix(0.5, stroke, u_carve), fr);
  float idx = clamp(band + carved, 0.0, 4.0);
  vec2 hq = rot(0.785) * P / (5.0*k); float ht = 1.0 - smoothstep(0.2, 0.3, length(fract(hq) - 0.5) - (1.0 - l)*0.3);
  vec3 col = idx < 0.5 ? u_ink1 : idx < 1.5 ? u_ink2 : idx < 2.5 ? u_ink3 : idx < 3.5 ? u_ink4 : u_paper;
  col = mix(col, mix(col, u_ink4, ht*0.4), u_halftone * step(2.5, idx) * step(idx, 3.5));
  col = mix(col, u_ink1, edge * 0.9);
  float wood = sin((P.x + fbm(P*vec2(0.002, 0.02))*120.0) * 0.15 / k) * 0.5 + 0.5;
  col = mix(col, col * (0.85 + 0.3*wood), u_woodgrain * 0.4 * step(idx, 3.5));
  col *= 1.0 - (hash(P) - 0.5)*u_grain*0.12;
  outColor = vec4(mix(src, clamp(col,0.,1.), u_blend), 1.0); }` });
