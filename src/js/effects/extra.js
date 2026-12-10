// ---------- NEW IN 2.0: blur, light, distort, glitch, halftone, print, artistic, texture, color, ascii ----------
// Effects inspired by Unicorn Studio's library, Paper Shaders and classic post-processing.
// Each shader is original; only the ideas are borrowed.
FX.list.forEach(f => { f.isNew = false; });
const NEWFX = [];
const ndef = o => { const f = def({ ...o, isNew: true }); NEWFX.push(f.id); return f; };
['blur', 'motion-blur', 'tilt-shift', 'bokeh'].forEach(id => { if (FX.byId[id]) FX.byId[id].cat = 'Blur'; });
const BLEND = ['blend', 'Blend', 0, 1, 0.01, 1];

// ===== BLUR =====
ndef({ id: 'zoom-blur', name: 'Zoom Blur', cat: 'Blur', desc: 'Rushes outward from a point, like a fast zoom.',
  c: [['amount', 'Amount', 0, 1, 0.01, 0.55], ['clear', 'Sharp centre', 0, 1, 0.01, 0.2], ...centerC, BLEND], handles: centerH,
  motion: { def: 'pulse', swell: [['amount', 0.5]] },
  fs: CTR + `void main(){ vec2 C = ctr(u_centerX, u_centerY); vec2 d = v_uv - C; float r = length(toA(d));
  float k = u_amount * 0.9 * smoothstep(u_clear*0.5, u_clear*0.5 + 0.35, r);
  vec3 s = vec3(0); float j = ign(gl_FragCoord.xy);
  for (int i = 0; i < 40; i++){ float t = (float(i) + j) / 40.0; s += tex(C + d * (1.0 - k*t)); }
  outColor = vec4(mix(tex(v_uv), s / 40.0, u_blend), 1.0); }` });

ndef({ id: 'spin-blur', name: 'Spin Blur', cat: 'Blur', desc: 'Whirls the frame around a point, like a spinning camera.',
  c: [['angle', 'Spin', 0, 90, 0.5, 14], ['clear', 'Sharp centre', 0, 1, 0.01, 0.15], ...centerC, BLEND], handles: centerH,
  motion: { def: 'breathe', swell: [['angle', 0.6]] },
  fs: CTR + `void main(){ vec2 C = ctr(u_centerX, u_centerY); vec2 p = toA(v_uv - C); float r = length(p);
  float a = radians(u_angle) * smoothstep(u_clear*0.4, u_clear*0.4 + 0.3, r);
  vec3 s = vec3(0); float j = ign(gl_FragCoord.xy);
  for (int i = 0; i < 40; i++){ float t = ((float(i) + j) / 40.0 - 0.5) * a; s += tex(C + fromA(rot(t) * p)); }
  outColor = vec4(mix(tex(v_uv), s / 40.0, u_blend), 1.0); }` });

const PROG = `float progAmt(){ vec2 d = vec2(cos(radians(u_angle)), sin(radians(u_angle))); float t = dot(v_uv - 0.5, d) + 0.5;
  return pow(smoothstep(u_start, u_start + max(0.02, u_length), t), u_curve); }`;
ndef({ id: 'progressive-blur', name: 'Progressive Blur', cat: 'Blur', desc: 'Sharp on one side, melting into blur on the other.',
  c: [['strength', 'Strength', 0, 60, 0.5, 24], ['angle', 'Direction', 0, 360, 1, 270], ['start', 'Start', 0, 1, 0.01, 0.35], ['length', 'Fade length', 0, 1, 0.01, 0.5], ['curve', 'Curve', 0.3, 3, 0.01, 1.2], ['tint', 'Tint', '#ffffff'], ['tintAmt', 'Tint amount', 0, 1, 0.01, 0]],
  passes: [
PROG + `void main(){ outColor = vec4(gaussAxis(u_texture, v_uv, vec2(1,0), u_strength*progAmt()*scaleK()), 1.0); }`,
PROG + `void main(){ float a = progAmt(); vec3 c = gaussAxis(u_texture, v_uv, vec2(0,1), u_strength*a*scaleK());
  c = mix(c, c * u_tint + u_tint*0.15, u_tintAmt * a); outColor = vec4(c, 1.0); }`] });

ndef({ id: 'diffuse', name: 'Diffuse', cat: 'Blur', desc: 'Scatters pixels into a frosted, grainy blur.',
  c: [['radius', 'Radius', 0, 60, 0.5, 14], ['grain', 'Grain', 0, 1, 0.01, 0.6], ['direction', 'Direction', ['All ways', 'Horizontal', 'Vertical'], 0], ['seed', 'Seed', 0, 100, 1, 1], BLEND],
  motion: { def: 'flow', flow: [['seed', 100, 1]] },
  fs: `void main(){ vec2 P = gl_FragCoord.xy; float r = u_radius * scaleK(); vec3 s = vec3(0);
  for (int i = 0; i < 6; i++){ vec2 h = hash2(P + float(i)*17.3 + floor(u_seed)*3.1) - 0.5;
    if (u_direction > 0.5 && u_direction < 1.5) h.y = 0.0; if (u_direction > 1.5) h.x = 0.0;
    s += texPx(P + h * 2.0 * r); }
  s /= 6.0; vec3 soft = discBlur(u_texture, v_uv, r * 0.6);
  vec3 c = mix(soft, s, u_grain); outColor = vec4(mix(tex(v_uv), c, u_blend), 1.0); }` });

// ===== LIGHT =====
ndef({ id: 'god-rays', name: 'God Rays', cat: 'Light', desc: 'Shafts of light stream out of the bright areas.',
  c: [['threshold', 'Threshold', 0, 1, 0.01, 0.6], ['length', 'Ray length', 0, 1, 0.01, 0.7], ['intensity', 'Intensity', 0, 3, 0.01, 1.5], ['decay', 'Falloff', 0.85, 1, 0.001, 0.965], ['color', 'Light colour', '#fff1d6'], ...centerC], handles: centerH,
  motion: { def: 'breathe', swell: [['intensity', 0.35], ['length', 0.2]] },
  passes: [
`void main(){ vec3 c = tex(v_uv); float l = luma(c); outColor = vec4(c * smoothstep(u_threshold, u_threshold + 0.2, l), 1.0); }`,
CTR + `void main(){ vec2 C = ctr(u_centerX, u_centerY); vec2 d = (v_uv - C) * u_length / 64.0; vec2 uv = v_uv;
  float w = 1.0; vec3 acc = vec3(0); float j = ign(gl_FragCoord.xy); uv -= d * j;
  for (int i = 0; i < 64; i++){ uv -= d; acc += texture(u_texture, uv).rgb * w; w *= u_decay; }
  outColor = vec4(acc / 18.0, 1.0); }`,
`void main(){ vec3 base = texIn(v_uv); vec3 r = tex(v_uv) * u_intensity * u_color;
  outColor = vec4(clamp(1.0 - (1.0 - base)*(1.0 - r), 0.0, 1.0), 1.0); }`] });

ndef({ id: 'light-beam', name: 'Light Beam', cat: 'Light', desc: 'A soft spotlight beam cutting through dusty air.',
  c: [['angle', 'Angle', -80, 80, 1, -24], ['position', 'Position', 0, 1, 0.01, 0.38], ['width', 'Width', 0.02, 0.6, 0.01, 0.16], ['spread', 'Spread', 0, 1, 0.01, 0.4], ['intensity', 'Intensity', 0, 2, 0.01, 1.2], ['dust', 'Dust', 0, 1, 0.01, 0.6], ['ambient', 'Darken outside', 0, 1, 0.01, 0.5], ['color', 'Colour', '#fff4dd']],
  motion: { def: 'flow', flow: [['position', 0.06, 0]], clock: true },
  fs: `void main(){ vec3 src = tex(v_uv); vec2 p = v_uv * aspectVec(); float t = u_clock;
  float a = radians(u_angle); vec2 dir = vec2(sin(a), -cos(a)); vec2 nrm = vec2(dir.y, -dir.x);
  vec2 o = vec2(u_position * aspectVec().x, 1.05);
  float along = dot(p - o, dir); float across = dot(p - o, nrm);
  float w = u_width * (1.0 + max(along, 0.0) * u_spread * 2.0);
  float beam = exp(-pow(across / w, 2.0) * 2.2) * smoothstep(-0.05, 0.15, along) * exp(-max(along, 0.0) * 0.5);
  beam *= 0.8 + 0.2 * fbm(vec2(along * 3.0 - t * 0.2, across * 6.0));
  float dust = 0.0;
  for (int i = 0; i < 2; i++){ vec2 q = p * (90.0 + float(i) * 70.0) + vec2(t * 3.0, -t * 5.0) * (1.0 + float(i)); vec2 id = floor(q); vec2 f = fract(q) - hash2(id);
    dust += smoothstep(0.08, 0.0, length(f)) * step(0.93, hash(id + 7.0)); }
  vec3 lit = src * (1.0 - u_ambient * (1.0 - beam)) + u_color * beam * u_intensity * 0.9 + u_color * dust * beam * u_dust * 1.5;
  outColor = vec4(clamp(lit, 0.0, 1.0), 1.0); }` });

ndef({ id: 'tri-light', name: 'Tri-Light', cat: 'Light', desc: 'Relights the image with three coloured lamps.',
  c: [['relief', 'Relief', 0, 3, 0.01, 1.2], ['smooth', 'Smoothness', 0, 1, 0.01, 0.4], ['strength', 'Light strength', 0, 2, 0.01, 1], ['ambient', 'Ambient', 0, 1, 0.01, 0.25], ['spin', 'Rotate lamps', 0, 360, 1, 30], ['color1', 'Lamp 1', '#ff1d67'], ['color2', 'Lamp 2', '#4040ee'], ['color3', 'Lamp 3', '#febb22'], BLEND],
  motion: { def: 'flow', flow: [['spin', 360, 0]] },
  fs: `void main(){ vec3 src = tex(v_uv); float k = scaleK();
  vec2 g = sobel(u_texture, v_uv, (1.5 + u_smooth * 8.0) * k) * u_relief;
  vec3 n = normalize(vec3(-g, 1.0)); vec3 acc = vec3(0); vec2 P = v_uv * aspectVec();
  vec3 cols[3]; cols[0] = u_color1; cols[1] = u_color2; cols[2] = u_color3;
  for (int i = 0; i < 3; i++){ float a = radians(u_spin) + float(i) * TAU / 3.0;
    vec2 lp = vec2(0.5 * aspectVec().x, 0.5) + vec2(cos(a), sin(a)) * 0.75;
    vec3 L = normalize(vec3(lp - P, 0.45)); float diff = max(dot(n, L), 0.0); float fall = 1.0 / (1.0 + dot(lp - P, lp - P) * 1.5);
    acc += cols[i] * diff * fall; }
  vec3 c = src * (u_ambient + acc * u_strength * 1.6);
  outColor = vec4(mix(src, clamp(c, 0.0, 1.0), u_blend), 1.0); }` });

ndef({ id: 'fog', name: 'Fog', cat: 'Light', desc: 'Drifting mist that thickens towards the ground.',
  c: [['density', 'Density', 0, 1, 0.01, 0.75], ['height', 'Ground level', 0, 1, 0.01, 0.6], ['scale', 'Cloud size', 0.3, 4, 0.01, 1.4], ['depth', 'Hide shadows', 0, 1, 0.01, 0.4], ['wind', 'Wind', 0, 2, 0.01, 0.6], ['color', 'Fog colour', '#d9dee6']],
  motion: { def: 'flow', clock: true },
  fs: `void main(){ vec3 src = tex(v_uv); vec2 p = v_uv * aspectVec() * u_scale * 2.0; float t = u_clock * u_wind * 0.15;
  float n = fbm(p + vec2(t, t * 0.2)); n = mix(n, fbm(p * 1.9 - vec2(t * 1.6, 0.0) + n), 0.5);
  float ground = smoothstep(u_height + 0.15, u_height - 0.55, v_uv.y);
  float dark = (1.0 - luma(src)) * u_depth;
  float f = clamp((n * 1.6 - 0.25) * u_density * (0.5 + ground * 1.4) + dark * ground * 0.6, 0.0, 0.95);
  outColor = vec4(mix(src, u_color, f), 1.0); }` });

ndef({ id: 'glow-border', name: 'Glow Border', cat: 'Light', desc: 'A rotating neon glow around the frame edge.',
  c: [['thickness', 'Thickness', 1, 60, 0.5, 10], ['glow', 'Glow', 0, 1, 0.01, 0.6], ['inset', 'Inset', 0, 120, 1, 18], ['radius', 'Corner radius', 0, 1, 0.01, 0.3], ['spin', 'Colour position', 0, 1, 0.01, 0], ['color1', 'Colour 1', '#ff1d67'], ['color2', 'Colour 2', '#4040ee'], ['color3', 'Colour 3', '#febb22']],
  motion: { def: 'flow', flow: [['spin', 1, 0]] },
  fs: `void main(){ vec2 P = gl_FragCoord.xy; float k = scaleK(); vec3 src = tex(v_uv); vec2 h = u_resolution * 0.5;
  vec2 inner = h - u_inset * k; float r = u_radius * min(inner.x, inner.y) * 0.5;
  float d = abs(sdRoundBox(P - h, inner, r)); float th = u_thickness * k * 0.5;
  float a = atan(P.y - h.y, P.x - h.x) / TAU + 0.5 + u_spin;
  vec3 col = ramp4(fract(a) < 0.5 ? fract(a) * 2.0 : 2.0 - fract(a) * 2.0, u_color1, u_color2, u_color3, u_color1);
  float core = smoothstep(th + 1.0, th - 1.0, d); float halo = exp(-max(d - th, 0.0) / (8.0 * k + u_glow * 40.0 * k)) * u_glow;
  vec3 c = 1.0 - (1.0 - src) * (1.0 - col * clamp(halo, 0.0, 1.0)); c = mix(c, col, core);
  outColor = vec4(c, 1.0); }` });

ndef({ id: 'neon-edges', name: 'Neon Edges', cat: 'Light', desc: 'Outlines turn into glowing neon tubes.',
  c: [['threshold', 'Edge threshold', 0, 1, 0.01, 0.25], ['width', 'Line width', 0.5, 4, 0.1, 1.2], ['glow', 'Glow', 0, 2, 0.01, 1], ['colorMode', 'Colour', ['From image', 'Single colour', 'Rainbow'], 0], ['color', 'Neon colour', '#ff1d67'], ['photo', 'Photo behind', 0, 1, 0.01, 0.12], ['saturation', 'Saturation', 0, 3, 0.01, 1.8]],
  passes: [
`void main(){ vec2 g = sobel(u_texture, v_uv, u_width * scaleK()); float e = smoothstep(u_threshold * 0.6, u_threshold * 0.6 + 0.12, length(g));
  vec3 c = tex(v_uv); vec3 col = u_colorMode < 0.5 ? normalize(saturateC(c, u_saturation) + 0.02) * 1.2 : u_colorMode < 1.5 ? u_color : rainbow(atan(g.y, g.x) / TAU + v_uv.x * 0.5);
  outColor = vec4(col * e, 1.0); }`,
`void main(){ vec3 e = tex(v_uv); vec3 halo = discBlur(u_texture, v_uv, 10.0 * scaleK()) * 2.2 + discBlur(u_texture, v_uv, 28.0 * scaleK()) * 1.6;
  vec3 c = texIn(v_uv) * u_photo + halo * u_glow + e * 1.3 + e * e;
  outColor = vec4(clamp(c, 0.0, 1.0), 1.0); }`] });

ndef({ id: 'nebula', name: 'Nebula', cat: 'Light', desc: 'Cosmic gas clouds and stars glowing over the image.',
  c: [['amount', 'Amount', 0, 1, 0.01, 0.65], ['scale', 'Scale', 0.3, 4, 0.01, 1.3], ['stars', 'Stars', 0, 1, 0.01, 0.5], ['darken', 'Night sky', 0, 1, 0.01, 0.5], ['useImage', 'Colours from image', false], ['color1', 'Gas 1', '#ff1d67'], ['color2', 'Gas 2', '#4040ee'], ['color3', 'Gas 3', '#febb22']],
  motion: { def: 'flow', clock: true },
  fs: `void main(){ vec3 src = tex(v_uv); vec2 p = v_uv * aspectVec() * u_scale * 2.0; float t = u_clock * 0.03;
  vec2 q = vec2(fbm(p + t), fbm(p + vec2(5.2, 1.3) - t)); float n = fbm(p + 3.0 * q);
  float n2 = fbm(p * 2.0 + 4.0 * q + 2.7);
  vec3 gas = u_useImage > 0.5 ? saturateC(discBlur(u_texture, v_uv + (q - 0.5) * 0.15, 40.0 * scaleK()), 1.8) * (n * 1.6) : ramp3(n2, u_color2, u_color1, u_color3) * smoothstep(0.25, 0.85, n) * 1.5;
  vec2 sp = gl_FragCoord.xy / (2.5 * scaleK()); vec2 id = floor(sp); float st = step(0.985, hash(id)) * smoothstep(0.5, 0.0, length(fract(sp) - 0.5)) * (0.5 + 0.5 * sin(u_clock * 2.0 + hash(id) * 40.0));
  vec3 base = src * (1.0 - u_darken * 0.7);
  vec3 c = 1.0 - (1.0 - base) * (1.0 - clamp(gas * u_amount, 0.0, 1.0)) + st * u_stars;
  outColor = vec4(clamp(c, 0.0, 1.0), 1.0); }` });

// ===== DISTORT =====
ndef({ id: 'spiral-warp', name: 'Spiral', cat: 'Distort', desc: 'Pulls the image into a spiral vortex.',
  c: [['twist', 'Twist', -6, 6, 0.01, 2.2], ['radius', 'Radius', 0.05, 1.5, 0.01, 0.7], ['zoom', 'Pull in', 0, 1, 0.01, 0.2], ...centerC, BLEND], handles: centerH,
  motion: { def: 'flow', flow: [['twist', 2, 0]] },
  fs: CTR + `void main(){ vec2 C = ctr(u_centerX, u_centerY); vec2 p = toA(v_uv - C); float r = length(p);
  float f = smoothstep(u_radius, 0.0, r); float a = u_twist * f * f * (1.0 + log(1.0 + 1.0 / max(r, 0.02)) * 0.25);
  vec2 q = rot(a) * p * (1.0 - u_zoom * f * 0.6);
  outColor = vec4(mix(tex(v_uv), texM(C + fromA(q)), u_blend), 1.0); }` });

ndef({ id: 'glass-tiles', name: 'Glass Tiles', cat: 'Distort', desc: 'Looking through a wall of bevelled glass blocks.',
  c: [['size', 'Tile size', 8, 200, 1, 60], ['refraction', 'Refraction', 0, 1, 0.01, 0.5], ['bevel', 'Bevel', 0, 0.5, 0.01, 0.18], ['shine', 'Shine', 0, 1, 0.01, 0.5], ['shape', 'Shape', ['Square', 'Round', 'Hex'], 0], ['frost', 'Frost', 0, 1, 0.01, 0.15], BLEND],
  fs: `void main(){ vec2 P = gl_FragCoord.xy; float s = u_size * scaleK(); vec2 id, f; vec3 src = tex(v_uv);
  if (u_shape > 1.5){ vec2 r = vec2(1.0, 1.7320508) * s; vec2 h = r * 0.5; vec2 a = mod(P, r) - h, b = mod(P - h, r) - h; vec2 g = dot(a,a) < dot(b,b) ? a : b; f = g / s; id = P - g; }
  else { id = (floor(P / s) + 0.5) * s; f = (P - id) / s; }
  float d = u_shape > 1.5 ? sdHex(f, 0.5) : u_shape > 0.5 ? length(f) - 0.5 : sdBox(f, vec2(0.5));
  float edge = smoothstep(-u_bevel - 0.001, 0.0, d);
  vec2 n = normalize(f + 1e-4) * edge;
  vec2 off = (-f * u_refraction * 0.9 + n * u_refraction * 0.6) * s;
  vec3 c = u_frost > 0.01 ? discBlur(u_texture, (P + off) / u_resolution, u_frost * 10.0 * scaleK()) : texPx(P + off);
  float spec = pow(max(0.0, dot(normalize(vec3(n, 0.6)), normalize(vec3(-0.5, 0.6, 0.6)))), 12.0) * edge;
  c += spec * u_shine; c *= 1.0 - edge * 0.25 * u_shine;
  outColor = vec4(mix(src, clamp(c, 0.0, 1.0), u_blend), 1.0); }` });

ndef({ id: 'cell-glass', name: 'Cell Glass', cat: 'Distort', desc: 'Voronoi glass shards, each refracting the scene.',
  c: [['cells', 'Cells', 3, 80, 1, 18], ['refraction', 'Refraction', 0, 1, 0.01, 0.55], ['edges', 'Edge lines', 0, 1, 0.01, 0.35], ['jitter', 'Irregular', 0, 1, 0.01, 1], ['tint', 'Tint shards', 0, 1, 0.01, 0.15], ['seed', 'Seed', 0, 100, 1, 4], BLEND],
  motion: { def: 'flow', flow: [['seed', 6, 0]] },
  fs: `void main(){ vec3 src = tex(v_uv); vec2 p = v_uv * aspectVec() * u_cells * 0.25 + u_seed * 0.37;
  vec4 v = voronoi(p, u_jitter); vec2 c = voronoiCenter(p, u_jitter);
  vec2 cuv = ((c - u_seed * 0.37) / (u_cells * 0.25)) / aspectVec();
  vec2 uv = mix(v_uv, cuv + (v_uv - cuv) * (1.0 - u_refraction * 0.8) + (hash2(c) - 0.5) * u_refraction * 0.06, u_refraction);
  vec3 col = tex(uv); col = mix(col, col * (0.75 + 0.5 * hash3(c)), u_tint);
  float e = smoothstep(0.06, 0.0, v.z); col = mix(col, vec3(1.0), e * u_edges * 0.8); col *= 1.0 - smoothstep(0.02, 0.0, v.z) * u_edges * 0.5;
  outColor = vec4(mix(src, col, u_blend), 1.0); }` });

// ===== GLITCH =====
ndef({ id: 'chroma-drift', name: 'Chroma Drift', cat: 'Glitch', desc: 'Colour channels drift apart and wobble.',
  c: [['amount', 'Amount', 0, 1, 0.01, 0.35], ['spread', 'Spread', 0, 1, 0.01, 0.5], ['angle', 'Angle', 0, 360, 1, 20], ['wobble', 'Wobble', 0, 1, 0.01, 0.4], ['tint', 'Tint', '#ffffff'], BLEND],
  motion: { def: 'flow', clock: true, swell: [['amount', 0.5]] },
  fs: `void main(){ vec2 uv = v_uv; float t = u_clock; vec2 d = vec2(cos(radians(u_angle)), sin(radians(u_angle))) * u_amount * 0.03;
  float w = (fbm(vec2(uv.y * 6.0, t * 0.6)) - 0.5) * u_wobble * 0.05; vec2 lens = (uv - 0.5) * u_spread * u_amount * 0.04;
  float r = texture(u_texture, uv + d + lens + vec2(w, 0)).r, g = texture(u_texture, uv).g, b = texture(u_texture, uv - d - lens - vec2(w, 0)).b;
  vec3 c = vec3(r, g, b) * u_tint; outColor = vec4(mix(tex(uv), c, u_blend), 1.0); }` });

ndef({ id: 'slices', name: 'Slice Shift', cat: 'Glitch', desc: 'The frame is cut into strips that slide out of place.',
  c: [['count', 'Slices', 2, 120, 1, 26], ['amount', 'Shift', 0, 1, 0.01, 0.35], ['density', 'How many move', 0, 1, 0.01, 0.45], ['direction', 'Cut', ['Horizontal', 'Vertical'], 0], ['chroma', 'Colour split', 0, 1, 0.01, 0.3], ['seed', 'Seed', 0, 100, 1, 7], BLEND],
  motion: { def: 'flow', flow: [['seed', 60, 0]] },
  fs: `void main(){ vec2 uv = v_uv; bool v = u_direction > 0.5; float coord = v ? uv.x : uv.y;
  float sid = floor(coord * u_count + hash1(floor(u_seed)) * 3.0); float h = hash(vec2(sid, floor(u_seed)));
  float on = step(1.0 - u_density, h); float sh = (hash(vec2(sid + 3.1, floor(u_seed) + 1.0)) - 0.5) * u_amount * 0.4 * on;
  vec2 o = v ? vec2(0, sh) : vec2(sh, 0); vec2 co = o * u_chroma * 0.3;
  vec3 c = vec3(texture(u_texture, fract(uv + o + co)).r, texture(u_texture, fract(uv + o)).g, texture(u_texture, fract(uv + o - co)).b);
  outColor = vec4(mix(tex(uv), c, u_blend), 1.0); }` });

ndef({ id: 'hologram', name: 'Hologram', cat: 'Glitch', desc: 'A flickering blue projection with scan bands.',
  c: [['color', 'Colour', '#4fd6ff'], ['lines', 'Scan lines', 50, 900, 1, 320], ['flicker', 'Flicker', 0, 1, 0.01, 0.35], ['glitch', 'Glitch bands', 0, 1, 0.01, 0.4], ['edge', 'Edge glow', 0, 2, 0.01, 0.8], ['background', 'Background', '#02060c'], ['transparency', 'See-through', 0, 1, 0.01, 0.25]],
  motion: { def: 'flow', clock: true },
  fs: `void main(){ vec2 uv = v_uv; float t = u_clock; float band = step(1.0 - u_glitch * 0.25, hash(vec2(floor(uv.y * 18.0 + t * 3.0), floor(t * 6.0))));
  uv.x += band * (hash(vec2(floor(t * 9.0), floor(uv.y * 40.0))) - 0.5) * 0.06;
  vec3 c = tex(uv); float l = luma(c); vec2 g = sobel(u_texture, uv, 1.5 * scaleK());
  float scan = 0.7 + 0.3 * sin((uv.y * u_lines - t * 8.0) * PI); float roll = 0.85 + 0.15 * smoothstep(0.0, 0.05, abs(fract(uv.y - t * 0.12) - 0.5));
  float fl = 1.0 - u_flicker * 0.35 * step(0.85, hash(vec2(floor(t * 14.0))));
  vec3 holo = u_color * (l * 1.2 + length(g) * u_edge) * scan * roll * fl + u_color * band * 0.15;
  vec3 o = mix(u_background, holo, clamp(l * 1.4 + 0.15, 0.0, 1.0)); o = mix(o, o + c * 0.4, u_transparency);
  outColor = vec4(clamp(o, 0.0, 1.0), 1.0); }` });

// ===== RETRO =====
ndef({ id: 'tv-static', name: 'TV Static', cat: 'Retro', desc: 'Bad reception: snow, rolling bars and ghosting.',
  c: [['snow', 'Snow', 0, 1, 0.01, 0.35], ['roll', 'Rolling bar', 0, 1, 0.01, 0.5], ['ghost', 'Ghosting', 0, 1, 0.01, 0.35], ['tracking', 'Tracking wobble', 0, 1, 0.01, 0.3], ['mono', 'Black & white', false]],
  motion: { def: 'flow', clock: true },
  fs: `void main(){ vec2 uv = v_uv; float t = u_clock + 1.0; vec2 P = gl_FragCoord.xy;
  uv.x += (vnoise(vec2(uv.y * 30.0, t * 4.0)) - 0.5) * u_tracking * 0.02;
  vec3 c = tex(uv) * 0.75 + tex(uv - vec2(0.012 * u_ghost * 3.0, 0)) * 0.25 * u_ghost + tex(uv) * 0.25 * (1.0 - u_ghost);
  float sn = hash(floor(P / max(1.0, scaleK() * 1.5)) + fract(t * 37.0) * 91.0);
  c = mix(c, vec3(sn), u_snow * 0.75);
  float bar = smoothstep(0.0, 0.12, abs(fract(uv.y * 0.8 + t * 0.15) - 0.5)) ; c *= mix(1.0, 0.65 + 0.35 * bar, u_roll);
  c += (1.0 - bar) * u_roll * 0.08;
  if (u_mono > 0.5) c = vec3(luma(c));
  outColor = vec4(clamp(c, 0.0, 1.0), 1.0); }` });

ndef({ id: 'tintype', name: 'Tintype', cat: 'Retro', desc: 'A 19th-century wet-plate photograph.',
  c: [['tone', 'Tone', ['Silver', 'Sepia', 'Cyan wash'], 0], ['contrast', 'Contrast', 0.5, 2, 0.01, 1.25], ['vignette', 'Vignette', 0, 1, 0.01, 0.7], ['stains', 'Chemical stains', 0, 1, 0.01, 0.5], ['edges', 'Plate edge', 0, 1, 0.01, 0.6], ['seed', 'Seed', 0, 100, 1, 2]],
  fs: `void main(){ vec2 uv = v_uv; vec3 src = tex(uv); float l = luma(discBlur(u_texture, uv, 1.2 * scaleK()));
  l = clamp((l - 0.5) * u_contrast + 0.5, 0.0, 1.0);
  vec3 tone = u_tone < 0.5 ? mix(vec3(0.06, 0.06, 0.055), vec3(0.86, 0.85, 0.8), l) : u_tone < 1.5 ? mix(vec3(0.12, 0.07, 0.03), vec3(0.93, 0.83, 0.66), l) : mix(vec3(0.03, 0.08, 0.12), vec3(0.8, 0.9, 0.92), l);
  vec2 p = uv * aspectVec(); float s = u_seed;
  float st = fbm(p * 3.0 + s) ; tone *= 1.0 - smoothstep(0.55, 0.8, st) * u_stains * 0.5; tone += smoothstep(0.62, 0.9, fbm(p * 5.0 - s)) * u_stains * 0.15;
  vec2 q = uv - 0.5; float vg = 1.0 - dot(q, q) * 2.6 * u_vignette; tone *= vg;
  float e = sdBox(q * aspectVec(), vec2(0.5 * aspectVec().x, 0.5) - 0.03 - fbm(p * 8.0 + s) * 0.05 * u_edges);
  tone = mix(tone, vec3(0.02), smoothstep(-0.01, 0.01, e) * u_edges);
  tone += (hash(gl_FragCoord.xy) - 0.5) * 0.05;
  outColor = vec4(clamp(tone, 0.0, 1.0), 1.0); }` });

// ===== HALFTONE =====
ndef({ id: 'cmyk-halftone', name: 'CMYK Halftone', cat: 'Halftone', desc: 'Four rotated ink screens, like a magazine print.',
  c: [['size', 'Dot size', 3, 60, 0.5, 10], ['angle', 'Screen angle', 0, 90, 1, 15], ['ink', 'Ink density', 0.3, 1.5, 0.01, 1], ['soft', 'Dot softness', 0, 1, 0.01, 0.25], ['black', 'Black ink', 0, 1, 0.01, 0.9], ['paper', 'Paper', '#f6f1e7'], BLEND],
  fs: `float dotScreen(vec2 P, float ang, float s, int ch, float soft){
  mat2 R = rot(radians(ang)); vec2 q = R * P; vec2 id = floor(q / s); vec2 cc = (id + 0.5) * s; vec2 cp = transpose(R) * cc;
  vec3 c = texPx(cp); float k = 1.0 - max(c.r, max(c.g, c.b)); float v;
  if (ch == 3) v = k * u_black; else { float comp = ch == 0 ? c.r : ch == 1 ? c.g : c.b; v = (1.0 - comp - k) / max(1.0 - k, 1e-3); }
  v = clamp(v * u_ink, 0.0, 1.0); float r = sqrt(v) * s * 0.62; float d = length(q - cc); float aa = 0.8 + soft * s * 0.3;
  return smoothstep(r + aa, r - aa, d); }
void main(){ vec2 P = gl_FragCoord.xy; float s = u_size * scaleK(); float soft = u_soft;
  float C = dotScreen(P, u_angle, s, 0, soft), M = dotScreen(P, u_angle + 60.0, s, 1, soft), Y = dotScreen(P, u_angle - 15.0, s, 2, soft), K = dotScreen(P, u_angle + 30.0, s, 3, soft);
  vec3 col = u_paper; col *= mix(vec3(1), vec3(0.0, 0.68, 0.94), C); col *= mix(vec3(1), vec3(0.93, 0.0, 0.55), M); col *= mix(vec3(1), vec3(1.0, 0.95, 0.0), Y); col *= mix(vec3(1), vec3(0.08), K);
  outColor = vec4(mix(tex(v_uv), col, u_blend), 1.0); }` });

ndef({ id: 'line-screen', name: 'Line Screen', cat: 'Halftone', desc: 'Parallel engraved lines that thicken in the shadows.',
  c: [['spacing', 'Line spacing', 2, 40, 0.5, 7], ['angle', 'Angle', 0, 180, 1, 30], ['wave', 'Waviness', 0, 1, 0.01, 0], ['contrast', 'Contrast', 0.5, 2.5, 0.01, 1.2], ['colorMode', 'Colour', ['Ink on paper', 'Original colours', 'White on black'], 0], ['ink', 'Ink', '#141414'], ['paper', 'Paper', '#f3eee3'], BLEND],
  fs: `void main(){ vec2 P = gl_FragCoord.xy; float s = u_spacing * scaleK(); vec2 q = rot(radians(u_angle)) * P;
  q.y += sin(q.x / s * 0.35) * s * u_wave * 1.5;
  vec3 c = tex(v_uv); float dark = clamp((1.0 - luma(c) - 0.5) * u_contrast + 0.5, 0.0, 1.0);
  float d = abs(fract(q.y / s) - 0.5) * 2.0; float w = dark; float m = smoothstep(w + 0.12, w - 0.12, d);
  vec3 o = u_colorMode < 0.5 ? mix(u_paper, u_ink, m) : u_colorMode < 1.5 ? mix(vec3(0.97), saturateC(c, 1.3) * 0.85, m) : vec3(smoothstep(1.0 - w + 0.12, 1.0 - w - 0.12, d));
  outColor = vec4(mix(tex(v_uv), o, u_blend), 1.0); }` });

ndef({ id: 'wave-lines', name: 'Wave Lines', cat: 'Halftone', desc: 'Horizontal lines lifted by brightness — a pulsar-chart look.',
  c: [['spacing', 'Line spacing', 3, 60, 0.5, 15], ['height', 'Lift', 0, 4, 0.01, 2], ['thickness', 'Thickness', 0.3, 4, 0.05, 1.2], ['smooth', 'Smoothness', 0, 1, 0.01, 0.35], ['colorMode', 'Colour', ['Lines from image', 'Single colour'], 1], ['line', 'Line colour', '#f4f4f0'], ['background', 'Background', '#0b0b0d'], BLEND],
  fs: `void main(){ vec2 P = gl_FragCoord.xy; float s = u_spacing * scaleK(); float amp = u_height * s * 2.0; float k = scaleK();
  float best = 1e9; vec3 bc = vec3(0); float j0 = floor(P.y / s);
  for (int i = -1; i <= 10; i++){ float yi = (j0 - float(i)) * s; if (float(i) * s > amp + s * 2.0) break;
    vec2 uv = vec2(P.x, yi) / u_resolution; vec3 c = u_smooth > 0.01 ? discBlur(u_texture, uv, u_smooth * s * 1.5) : tex(uv);
    float y = yi + luma(c) * amp; float d = abs(P.y - y); if (d < best){ best = d; bc = c; } }
  float m = smoothstep(u_thickness * k + 0.8, u_thickness * k - 0.8, best);
  vec3 lc = u_colorMode < 0.5 ? saturateC(bc, 1.3) * 1.2 : u_line;
  outColor = vec4(mix(tex(v_uv), mix(u_background, lc, m), u_blend), 1.0); }` });

ndef({ id: 'spiral-line', name: 'Spiral Line', cat: 'Halftone', desc: 'One continuous spiral that thickens to draw the image.',
  c: [['spacing', 'Spacing', 3, 40, 0.5, 9], ['contrast', 'Contrast', 0.5, 2.5, 0.01, 1.2], ['rings', 'Shape', ['Spiral', 'Rings'], 0], ['ink', 'Ink', '#121212'], ['paper', 'Paper', '#f4efe4'], ...centerC, BLEND], handles: centerH,
  fs: CTR + `void main(){ vec2 C = ctr(u_centerX, u_centerY) * u_resolution; vec2 p = gl_FragCoord.xy - C; float s = u_spacing * scaleK();
  float r = length(p); float th = atan(p.y, p.x) / TAU; float x = u_rings > 0.5 ? r / s : r / s - th;
  float d = abs(fract(x) - 0.5) * 2.0;
  float dark = clamp((1.0 - luma(tex(v_uv)) - 0.5) * u_contrast + 0.5, 0.0, 1.0);
  float m = smoothstep(dark + 0.1, dark - 0.1, d) * step(0.02, dark);
  outColor = vec4(mix(tex(v_uv), mix(u_paper, u_ink, m), u_blend), 1.0); }` });

ndef({ id: 'interference', name: 'Interference', cat: 'Halftone', desc: 'Two ripple sources overlap into moiré bands.',
  c: [['frequency', 'Frequency', 5, 200, 0.5, 60], ['separation', 'Separation', 0, 1, 0.01, 0.35], ['threshold', 'Image strength', 0, 1, 0.01, 0.7], ['colorMode', 'Colour', ['Ink on paper', 'Original colours', 'Duo colour'], 1], ['color1', 'Colour A', '#4040ee'], ['color2', 'Colour B', '#f4efe4'], ['phase', 'Phase', 0, 1, 0.01, 0], BLEND],
  motion: { def: 'flow', flow: [['phase', 1, 0]] },
  fs: `void main(){ vec2 p = (v_uv - 0.5) * aspectVec(); vec2 a = vec2(-u_separation * 0.5, 0.0), b = vec2(u_separation * 0.5, 0.1 * u_separation);
  float w = sin(length(p - a) * u_frequency - u_phase * TAU) * sin(length(p - b) * u_frequency + u_phase * TAU);
  vec3 c = tex(v_uv); float l = luma(c); float m = smoothstep(-0.05, 0.05, w + (l - 0.5) * 2.0 * u_threshold);
  vec3 o = u_colorMode < 0.5 ? mix(vec3(0.07), vec3(0.95, 0.93, 0.88), m) : u_colorMode < 1.5 ? c * (0.35 + 0.75 * m) : mix(u_color1, u_color2, m);
  outColor = vec4(mix(c, o, u_blend), 1.0); }` });

// ===== PRINT =====
ndef({ id: 'guilloche', name: 'Guilloche', cat: 'Print', desc: 'Banknote engraving — woven wave lines carry the image.',
  c: [['spacing', 'Line spacing', 2, 30, 0.5, 6], ['waves', 'Wave count', 1, 30, 0.5, 8], ['depth', 'Wave depth', 0, 3, 0.01, 1.2], ['contrast', 'Contrast', 0.5, 2.5, 0.01, 1.2], ['ink', 'Ink', '#1f4a3c'], ['paper', 'Paper', '#efe9d6'], ['tint', 'Paper tint from image', 0, 1, 0.01, 0.15], BLEND],
  fs: `void main(){ vec2 P = gl_FragCoord.xy; float s = u_spacing * scaleK(); vec2 uv = v_uv; vec3 c = tex(uv);
  float dark = clamp((1.0 - luma(c) - 0.5) * u_contrast + 0.5, 0.0, 1.0);
  float w1 = sin(uv.x * u_waves * TAU) * u_depth * s * 2.5 + sin(uv.x * u_waves * 3.0 * TAU + uv.y * 4.0) * u_depth * s * 0.6;
  float w2 = sin(uv.x * u_waves * TAU + PI) * u_depth * s * 2.5 - sin(uv.x * u_waves * 2.0 * TAU) * u_depth * s * 0.8;
  float d1 = abs(fract((P.y + w1) / s) - 0.5) * 2.0, d2 = abs(fract((P.y + w2) / (s * 1.13)) - 0.5) * 2.0;
  float th = dark * 0.9; float m = max(smoothstep(th + 0.12, th - 0.12, d1), smoothstep(th * 0.8 + 0.12, th * 0.8 - 0.12, d2) * smoothstep(0.25, 0.6, dark));
  vec3 paper = mix(u_paper, u_paper * (0.8 + 0.4 * c), u_tint);
  outColor = vec4(mix(c, mix(paper, u_ink, m), u_blend), 1.0); }` });

ndef({ id: 'analog-print', name: 'Analog Print', cat: 'Print', desc: 'A worn film print: faded colour, dust, scratches, gate weave.',
  c: [['fade', 'Fade', 0, 1, 0.01, 0.45], ['warmth', 'Warmth', -1, 1, 0.01, 0.35], ['grain', 'Grain', 0, 1, 0.01, 0.45], ['dust', 'Dust', 0, 1, 0.01, 0.4], ['scratches', 'Scratches', 0, 1, 0.01, 0.35], ['weave', 'Gate weave', 0, 1, 0.01, 0.3], ['vignette', 'Vignette', 0, 1, 0.01, 0.45], ['seed', 'Seed', 0, 100, 1, 3]],
  motion: { def: 'flow', clock: true },
  fs: `void main(){ float t = floor(u_clock * 12.0) + u_seed; vec2 uv = v_uv + (vec2(vnoise(vec2(t * 0.3, 1.0)), vnoise(vec2(2.0, t * 0.3))) - 0.5) * u_weave * 0.01;
  vec3 c = tex(uv); c = mix(c, c * 0.82 + 0.1, u_fade); c = mix(vec3(luma(c)), c, 1.0 - u_fade * 0.35);
  c *= vec3(1.0 + u_warmth * 0.12, 1.0 + u_warmth * 0.02, 1.0 - u_warmth * 0.15); c = mix(c, c + vec3(0.04, 0.0, 0.05), u_fade * smoothstep(0.4, 0.0, luma(c)));
  vec2 P = gl_FragCoord.xy / scaleK(); c += (hash(floor(P / 1.5) + t * 7.1) - 0.5) * u_grain * 0.22 * (1.0 - abs(luma(c) - 0.5));
  vec2 dp = P / 6.0; vec2 di = floor(dp); float speck = step(0.996 - u_dust * 0.006, hash(di + t * 3.3)) * smoothstep(0.5, 0.1, length(fract(dp) - 0.5));
  c = mix(c, vec3(hash(di) > 0.5 ? 0.95 : 0.05), speck);
  float sx = hash1(t * 1.7); float sc = step(0.6, hash1(t * 2.9)) * smoothstep(1.2, 0.0, abs(gl_FragCoord.x / scaleK() - sx * u_resolution.x / scaleK())) * u_scratches;
  c = mix(c, vec3(0.9), sc * 0.7);
  vec2 q = uv - 0.5; c *= 1.0 - dot(q, q) * 2.2 * u_vignette;
  c *= 1.0 + (hash1(t) - 0.5) * 0.06;
  outColor = vec4(clamp(c, 0.0, 1.0), 1.0); }` });

ndef({ id: 'cyanotype', name: 'Cyanotype', cat: 'Print', desc: 'Prussian-blue sun print on rag paper.',
  c: [['contrast', 'Contrast', 0.5, 2.5, 0.01, 1.3], ['exposure', 'Exposure', -0.5, 0.5, 0.01, 0], ['blue', 'Blue', '#123d7a'], ['paper', 'Paper', '#f1ecde'], ['brush', 'Brushed edge', 0, 1, 0.01, 0.6], ['paperTex', 'Paper texture', 0, 1, 0.01, 0.5], ['seed', 'Seed', 0, 100, 1, 5]],
  fs: `void main(){ vec2 uv = v_uv; float l = clamp((luma(tex(uv)) + u_exposure - 0.5) * u_contrast + 0.5, 0.0, 1.0);
  vec2 p = uv * aspectVec(); float n = fbm(p * 40.0) * 0.5 + fbm(p * 6.0 + u_seed) * 0.5;
  vec3 col = mix(u_blue * (0.75 + 0.35 * n * u_paperTex), mix(u_blue, u_paper, 0.85), l);
  vec2 q = abs(uv - 0.5) * 2.0; float edge = max(q.x, q.y) + (fbm(p * 7.0 + u_seed) - 0.5) * 0.25 + (vnoise(vec2(uv.y * 60.0, u_seed)) - 0.5) * 0.06;
  float inside = smoothstep(0.98, 0.9, edge * (0.92 + u_brush * 0.1)); col = mix(u_paper * (0.95 + 0.05 * n), col, mix(1.0, inside, u_brush));
  col *= 1.0 - (hash(gl_FragCoord.xy) - 0.5) * 0.06 * u_paperTex;
  outColor = vec4(clamp(col, 0.0, 1.0), 1.0); }` });

// ===== ARTISTIC =====
ndef({ id: 'stained-glass', name: 'Stained Glass', cat: 'Artistic', desc: 'Jewel-toned glass panes held by dark lead lines.',
  c: [['cells', 'Panes', 4, 90, 1, 26], ['lead', 'Lead width', 0, 0.3, 0.005, 0.07], ['saturation', 'Saturation', 0.5, 3, 0.01, 1.6], ['glow', 'Light through glass', 0, 1, 0.01, 0.5], ['glassTex', 'Glass texture', 0, 1, 0.01, 0.5], ['leadColor', 'Lead colour', '#141414'], ['seed', 'Seed', 0, 100, 1, 2]],
  fs: `void main(){ vec2 p = v_uv * aspectVec() * u_cells * 0.3 + u_seed * 0.31; vec4 v = voronoi(p, 0.9); vec2 c = voronoiCenter(p, 0.9);
  vec2 cuv = ((c - u_seed * 0.31) / (u_cells * 0.3)) / aspectVec(); vec3 col = saturateC(tex(clamp(cuv, 0.0, 1.0)), u_saturation);
  col *= 0.85 + 0.3 * fbm(p * 3.0 + c) * u_glassTex; col += smoothstep(0.6, 0.0, v.x) * u_glow * 0.25 * col;
  float lead = smoothstep(u_lead, u_lead * 0.5, v.z); vec3 o = mix(col, u_leadColor, lead);
  o += lead * smoothstep(u_lead * 0.4, 0.0, abs(v.z - u_lead * 0.65)) * 0.12;
  outColor = vec4(clamp(o, 0.0, 1.0), 1.0); }` });

ndef({ id: 'mondrian', name: 'Mondrian', cat: 'Artistic', desc: 'Primary-colour blocks and black grid lines.',
  c: [['depth', 'Divisions', 1, 8, 1, 5], ['line', 'Line width', 0, 20, 0.5, 6], ['colorful', 'Colour blocks', 0, 1, 0.01, 0.55], ['useImage', 'Image colours', false], ['red', 'Red', '#d4232b'], ['blue', 'Blue', '#1f3f99'], ['yellow', 'Yellow', '#f4c51e'], ['seed', 'Seed', 0, 100, 1, 11]],
  fs: `void main(){ vec2 uv = v_uv; vec2 lo = vec2(0), hi = vec2(1); float id = floor(u_seed) + 1.0;
  for (int i = 0; i < 8; i++){ if (float(i) >= u_depth) break; vec2 sz = (hi - lo) * aspectVec();
    bool vert = sz.x > sz.y * (0.7 + hash1(id) * 0.6); float sp = 0.3 + 0.4 * hash1(id * 1.7 + 3.0);
    if (vert){ float x = mix(lo.x, hi.x, sp); if (uv.x < x){ hi.x = x; id = id * 2.0; } else { lo.x = x; id = id * 2.0 + 1.0; } }
    else { float y = mix(lo.y, hi.y, sp); if (uv.y < y){ hi.y = y; id = id * 2.0 + 0.5; } else { lo.y = y; id = id * 2.0 + 1.5; } } }
  vec2 cc = (lo + hi) * 0.5; vec3 s = tex(cc); float l = luma(s); vec3 hsv = rgb2hsv(s);
  vec3 col;
  if (u_useImage > 0.5) col = s;
  else if (hash1(id * 3.3) < u_colorful * (0.4 + hsv.y)) { float h = hsv.x; col = (h < 0.1 || h > 0.85) ? u_red : (h < 0.45 ? u_yellow : u_blue); if (hsv.y < 0.15) col = l > 0.5 ? u_yellow : u_blue; }
  else col = l < 0.18 ? vec3(0.08) : vec3(0.95, 0.94, 0.9);
  vec2 P = uv * u_resolution; float lw = u_line * scaleK() * 0.5; vec2 dl = min(P - lo * u_resolution, hi * u_resolution - P);
  float m = smoothstep(lw + 0.7, lw - 0.7, min(dl.x, dl.y));
  outColor = vec4(mix(col, vec3(0.06), m), 1.0); }` });

ndef({ id: 'outline', name: 'Cartoon', cat: 'Artistic', desc: 'Flat cel-shaded colour with bold ink outlines.',
  c: [['levels', 'Colour levels', 2, 10, 1, 4], ['smooth', 'Smoothing', 0, 1, 0.01, 0.5], ['line', 'Outline weight', 0, 4, 0.05, 1.4], ['threshold', 'Outline threshold', 0, 1, 0.01, 0.3], ['saturation', 'Saturation', 0, 3, 0.01, 1.4], ['ink', 'Ink', '#111111']],
  fs: `void main(){ float k = scaleK(); vec3 b = discBlur(u_texture, v_uv, (1.0 + u_smooth * 6.0) * k);
  vec3 hsv = rgb2hsv(saturateC(b, u_saturation)); hsv.z = (floor(hsv.z * u_levels) + 0.5) / u_levels; vec3 c = hsv2rgb(hsv);
  vec2 g = sobel(u_texture, v_uv, max(0.5, u_line) * k); float e = smoothstep(u_threshold * 0.5, u_threshold * 0.5 + 0.1, length(g)) * step(0.01, u_line);
  outColor = vec4(mix(c, u_ink, e), 1.0); }` });

ndef({ id: 'pencil-sketch', name: 'Pencil Sketch', cat: 'Artistic', desc: 'Graphite drawing with soft shading and hatching.',
  c: [['strength', 'Line strength', 0, 2, 0.01, 1], ['blur', 'Stroke width', 1, 30, 0.5, 8], ['hatching', 'Hatching', 0, 1, 0.01, 0.5], ['angle', 'Hatch angle', 0, 180, 1, 40], ['color', 'Colour wash', 0, 1, 0.01, 0], ['paper', 'Paper', '#f5f2ea'], ['lead', 'Graphite', '#2b2b2e']],
  passes: [
`void main(){ outColor = vec4(gaussAxis(u_texture, v_uv, vec2(1,0), u_blur * scaleK()), 1.0); }`,
`void main(){ outColor = vec4(gaussAxis(u_texture, v_uv, vec2(0,1), u_blur * scaleK()), 1.0); }`,
`void main(){ vec3 src = texIn(v_uv); float g = luma(src); float b = luma(tex(v_uv));
  float dodge = clamp(g / max(1e-3, b + 0.02), 0.0, 1.0); float line = 1.0 - pow(dodge, 1.0 + u_strength * 3.0);
  vec2 P = gl_FragCoord.xy / scaleK(); vec2 q = rot(radians(u_angle)) * P; float h1 = smoothstep(0.55, 0.0, abs(fract(q.y / 5.0 + vnoise(q * 0.05) * 0.3) - 0.5) * 2.0);
  vec2 q2 = rot(radians(u_angle + 70.0)) * P; float h2 = smoothstep(0.55, 0.0, abs(fract(q2.y / 5.0) - 0.5) * 2.0);
  float shade = (1.0 - g); float hatch = (h1 * smoothstep(0.35, 0.7, shade) + h2 * smoothstep(0.6, 0.9, shade)) * u_hatching * 0.6;
  float ink = clamp(line + hatch, 0.0, 1.0) * (0.85 + 0.3 * vnoise(P * 0.8));
  vec3 paper = mix(u_paper, u_paper * mix(vec3(1), src * 1.2, 0.6), u_color);
  outColor = vec4(mix(paper, u_lead, ink), 1.0); }`] });

// ===== PIXEL =====
ndef({ id: 'recursive-grid', name: 'Recursive Grid', cat: 'Pixel', desc: 'Detail-aware blocks: big where calm, tiny where busy.',
  c: [['maxSize', 'Largest block', 16, 400, 1, 160], ['levels', 'Levels', 1, 6, 1, 5], ['detail', 'Detail sensitivity', 0, 1, 0.01, 0.6], ['gap', 'Gap', 0, 0.4, 0.01, 0.06], ['radius', 'Rounding', 0, 0.5, 0.01, 0.08], ['outline', 'Outline only', false], ['background', 'Gap colour', '#0b0b0d']],
  fs: `float cellVar(vec2 o, float s){ float a = luma(texPx(o + s * vec2(0.5))); float m = 0.0;
  for (int i = 0; i < 4; i++){ vec2 d = vec2(i == 0 || i == 2 ? 0.2 : 0.8, i < 2 ? 0.2 : 0.8); m = max(m, abs(luma(texPx(o + s * d)) - a)); } return m; }
void main(){ vec2 P = gl_FragCoord.xy; float s = u_maxSize * scaleK(); vec2 o = floor(P / s) * s;
  for (int i = 0; i < 6; i++){ if (float(i) >= u_levels - 1.0 || s < 4.0) break; if (cellVar(o, s) < (1.0 - u_detail) * 0.35) break; s *= 0.5; o = floor(P / s) * s; }
  vec3 col = texPx(o + s * 0.5); vec2 f = (P - o) / s - 0.5; float d = sdRoundBox(f, vec2(0.5 - u_gap * 0.5), u_radius);
  float m = smoothstep(1.0 / s, -1.0 / s, d); if (u_outline > 0.5) m *= smoothstep(-2.0 / s, -0.5 / s, d) * 1.0 + 0.0;
  outColor = vec4(mix(u_background, col, m), 1.0); }` });

ndef({ id: 'metaballs', name: 'Metaballs', cat: 'Premium', desc: 'Gooey liquid blobs reveal the image beneath.',
  c: [['count', 'Blobs', 2, 16, 1, 9], ['size', 'Size', 0.05, 0.5, 0.01, 0.2], ['goo', 'Gooeyness', 0, 1, 0.01, 0.6], ['background', 'Background', '#0b0b0d'], ['rim', 'Rim light', 0, 1, 0.01, 0.5], ['seed', 'Seed', 0, 100, 1, 1]],
  motion: { def: 'flow', clock: true },
  fs: `void main(){ vec2 p = v_uv * aspectVec(); float f = 0.0; float t = u_clock * 0.25;
  for (int i = 0; i < 16; i++){ if (float(i) >= u_count) break; float fi = float(i) + u_seed * 3.1;
    vec2 c = vec2(0.5 * aspectVec().x, 0.5) + vec2(sin(t * (0.6 + hash1(fi) * 0.8) + fi * 2.1) * 0.4 * aspectVec().x, cos(t * (0.5 + hash1(fi + 9.0) * 0.8) + fi * 1.3) * 0.38);
    float r = u_size * (0.6 + 0.8 * hash1(fi + 4.0)); f += r * r / max(dot(p - c, p - c), 1e-4); }
  float th = mix(1.0, 3.0, 1.0 - u_goo); float m = smoothstep(th - 0.08, th + 0.08, f);
  float rim = smoothstep(th + 0.6, th, f) * m * u_rim;
  vec3 col = mix(u_background, tex(v_uv), m) + rim * 0.5;
  outColor = vec4(clamp(col, 0.0, 1.0), 1.0); }` });

// ===== TEXTURE =====
ndef({ id: 'rain-glass', name: 'Rain on Glass', cat: 'Texture', desc: 'Water droplets on a window, background softly blurred.',
  c: [['drops', 'Droplets', 0, 1, 0.01, 0.6], ['size', 'Drop size', 0.3, 3, 0.01, 1], ['blur', 'Background blur', 0, 30, 0.5, 10], ['refraction', 'Refraction', 0, 1, 0.01, 0.6], ['fog', 'Condensation', 0, 1, 0.01, 0.25], ['seed', 'Seed', 0, 100, 1, 3]],
  motion: { def: 'flow', clock: true },
  fs: `vec3 dropLayer(vec2 uv, float sc, float t, float seed){ vec2 p = uv * aspectVec() * sc; vec2 id = floor(p); vec2 f = fract(p) - 0.5;
  vec3 h = hash3(id + seed); float fall = fract(t * (0.05 + h.z * 0.1) + h.x); vec2 c = (h.xy - 0.5) * 0.7; c.y += 0.4 - fall * 0.8 * step(0.75, h.z);
  float r = (0.08 + h.z * 0.14); vec2 d = (f - c) * vec2(1.0, 1.15); float dl = length(d);
  float m = smoothstep(r, r * 0.8, dl) * step(1.0 - u_drops, h.y);
  return vec3(d / r, m); }
void main(){ vec2 uv = v_uv; float t = u_clock + u_seed * 7.0;
  vec3 a = dropLayer(uv, 7.0 / u_size, t, u_seed), b = dropLayer(uv + 0.37, 13.0 / u_size, t * 1.3, u_seed + 9.0), c = dropLayer(uv + 0.71, 26.0 / u_size, t * 0.7, u_seed + 21.0);
  vec2 n = vec2(0); float m = 0.0; if (a.z > m){ n = a.xy; m = a.z; } if (b.z > m * 0.9){ n = mix(n, b.xy, b.z); m = max(m, b.z); } if (c.z > m * 0.9){ n = mix(n, c.xy, c.z); m = max(m, c.z); }
  vec3 bg = discBlur(u_texture, uv, u_blur * scaleK()); bg = mix(bg, bg * 0.85 + 0.15, u_fog * 0.8);
  vec3 drop = tex(uv - n * u_refraction * 0.06) * 1.05 + pow(max(0.0, -n.y), 3.0) * 0.12 * m;
  outColor = vec4(clamp(mix(bg, drop, m), 0.0, 1.0), 1.0); }` });

ndef({ id: 'knit', name: 'Knit', cat: 'Texture', desc: 'The picture knitted into a cosy sweater.',
  c: [['size', 'Stitch size', 4, 60, 0.5, 18], ['colors', 'Yarn colours', 2, 32, 1, 10], ['fuzz', 'Fuzz', 0, 1, 0.01, 0.45], ['depth', 'Depth', 0, 1, 0.01, 0.6], ['background', 'Gap colour', '#1a1614']],
  fs: `void main(){ vec2 P = gl_FragCoord.xy; float s = u_size * scaleK(); vec2 cell = vec2(s, s * 1.15);
  vec2 id = floor(P / cell); vec2 f = fract(P / cell); vec3 c = texPx((id + 0.5) * cell);
  c = floor(c * u_colors + 0.5) / u_colors;
  float side = f.x < 0.5 ? -1.0 : 1.0; vec2 q = vec2(f.x < 0.5 ? f.x : 1.0 - f.x, f.y) - vec2(0.27, 0.5);
  q = rot(side * -0.65) * q * vec2(2.6, 1.15); float d = length(q) - 0.5;
  float fz = (vnoise(P * 0.9) - 0.5) * u_fuzz * 0.25; float m = smoothstep(0.03, -0.05, d + fz);
  float sh = 1.05 - u_depth * 0.4 * smoothstep(-0.5, 0.0, d) - u_depth * 0.15 * (1.0 - f.y);
  vec3 col = mix(u_background, c * sh * (0.92 + 0.16 * vnoise(P * 2.0)), m);
  outColor = vec4(col, 1.0); }` });

ndef({ id: 'paper-texture', name: 'Paper Texture', cat: 'Texture', desc: 'Prints the image onto fibrous, slightly crumpled paper.',
  c: [['fibers', 'Fibres', 0, 1, 0.01, 0.5], ['crumple', 'Crumple', 0, 1, 0.01, 0.35], ['grain', 'Grain', 0, 1, 0.01, 0.4], ['absorb', 'Ink absorb', 0, 1, 0.01, 0.35], ['paper', 'Paper', '#f3eee2'], ['seed', 'Seed', 0, 100, 1, 4], BLEND],
  fs: `void main(){ vec2 uv = v_uv; vec2 p = uv * aspectVec(); vec3 src = tex(uv); vec2 P = gl_FragCoord.xy / scaleK();
  float fib = 0.0; for (int i = 0; i < 3; i++){ vec2 q = rot(hash1(float(i) + u_seed) * 6.28) * P * vec2(0.02, 0.6); fib += smoothstep(0.75, 1.0, vnoise(q + float(i) * 13.0)); }
  vec4 v = voronoi(p * 4.0 + u_seed, 1.0); float crease = smoothstep(0.05, 0.0, v.z) * 0.5 + (fbm(p * 6.0 + u_seed) - 0.5) * 0.6;
  vec2 g = vec2(dFdx(crease), dFdy(crease)) * 60.0; float lightC = clamp(0.5 + dot(g, vec2(0.6, 0.8)), 0.0, 1.0);
  vec3 ink = mix(src, discBlur(u_texture, uv, 2.0 * scaleK()), u_absorb);
  vec3 col = ink * u_paper; col *= 1.0 - fib * u_fibers * 0.12; col *= 1.0 + (lightC - 0.5) * u_crumple * 0.5;
  col += (hash(floor(P)) - 0.5) * u_grain * 0.08;
  outColor = vec4(mix(src, clamp(col, 0.0, 1.0), u_blend), 1.0); }` });

// ===== COLOR =====
ndef({ id: 'mesh-gradient', name: 'Mesh Gradient', cat: 'Color', desc: 'Melts the image into a soft, flowing colour gradient.',
  c: [['softness', 'Softness', 5, 120, 0.5, 55], ['warp', 'Flow', 0, 1, 0.01, 0.85], ['saturation', 'Saturation', 0, 2.5, 0.01, 1.6], ['grain', 'Grain', 0, 1, 0.01, 0.3], ['phase', 'Phase', 0, 1, 0.01, 0]],
  motion: { def: 'flow', flow: [['phase', 1, 0]] },
  passes: [
`void main(){ vec2 uv = v_uv + (vec2(fbm(v_uv * 2.5 + u_phase * 2.0), fbm(v_uv * 2.5 + 7.0 - u_phase * 2.0)) - 0.5) * u_warp * 0.35; outColor = vec4(tex(uv), 1.0); }`,
`void main(){ outColor = vec4(gaussAxis(u_texture, v_uv, vec2(1,0), u_softness * scaleK()), 1.0); }`,
`void main(){ vec3 c = gaussAxis(u_texture, v_uv, vec2(0,1), u_softness * scaleK()); c = saturateC(c, u_saturation);
  c += (hash(gl_FragCoord.xy) - 0.5) * u_grain * 0.12; outColor = vec4(clamp(c, 0.0, 1.0), 1.0); }`] });

ndef({ id: 'grain-gradient', name: 'Grain Gradient', cat: 'Color', desc: 'Grainy three-colour gradient mapped from brightness.',
  c: [['color1', 'Shadows', '#120d2b'], ['color2', 'Mids', '#ff1d67'], ['color3', 'Highlights', '#febb22'], ['grain', 'Grain', 0, 1, 0.01, 0.6], ['smooth', 'Smoothness', 0, 1, 0.01, 0.4], ['offset', 'Shift', -0.5, 0.5, 0.01, 0], BLEND],
  fs: `void main(){ vec3 src = tex(v_uv); float l = luma(discBlur(u_texture, v_uv, u_smooth * 20.0 * scaleK())) + u_offset;
  float n = (hash(gl_FragCoord.xy) - 0.5) * u_grain * 0.45; vec3 c = ramp3(l + n, u_color1, u_color2, u_color3);
  outColor = vec4(mix(src, c, u_blend), 1.0); }` });

ndef({ id: 'cross-process', name: 'Cross Process', cat: 'Color', desc: 'Slide film in C-41 chemistry: punchy, shifted colour.',
  c: [['amount', 'Amount', 0, 1, 0.01, 0.8], ['contrast', 'Contrast', 0.5, 2, 0.01, 1.2], ['tint', 'Highlight tint', '#f6ffb0'], ['shadow', 'Shadow tint', '#1e2a6e']],
  fs: `void main(){ vec3 c = tex(v_uv); vec3 x;
  x.r = smoothstep(0.05, 0.95, c.r); x.g = pow(c.g, 0.85); x.b = c.b * 0.65 + 0.12;
  x = contrastC(x, u_contrast); float l = luma(x); x = mix(x, x * u_shadow * 2.0, smoothstep(0.45, 0.0, l) * 0.4); x = mix(x, x * u_tint, smoothstep(0.5, 1.0, l) * 0.5);
  outColor = vec4(mix(c, clamp(x, 0.0, 1.0), u_amount), 1.0); }` });

ndef({ id: 'split-tone', name: 'Split Tone', cat: 'Color', desc: 'One colour in the shadows, another in the highlights.',
  c: [['shadow', 'Shadows', '#1f5f8b'], ['highlight', 'Highlights', '#ffb36b'], ['balance', 'Balance', -1, 1, 0.01, 0], ['strength', 'Strength', 0, 1, 0.01, 0.55], ['desat', 'Desaturate first', 0, 1, 0.01, 0.2]],
  fs: `void main(){ vec3 c = tex(v_uv); vec3 b = saturateC(c, 1.0 - u_desat); float l = luma(b); float w = smoothstep(0.0, 1.0, l + u_balance * 0.4);
  vec3 tone = mix(u_shadow, u_highlight, w); vec3 o = mix(b, blendMode(b, tone, 8.0), u_strength);
  outColor = vec4(clamp(o, 0.0, 1.0), 1.0); }` });

// ===== BASIC =====
ndef({ id: 'film-grain', name: 'Film Grain', cat: 'Basic', desc: 'Organic grain that sits mostly in the midtones.',
  c: [['amount', 'Amount', 0, 1, 0.01, 0.4], ['size', 'Grain size', 0.5, 4, 0.05, 1.3], ['roughness', 'Roughness', 0, 1, 0.01, 0.5], ['color', 'Colour grain', 0, 1, 0.01, 0.2], ['seed', 'Seed', 0, 100, 1, 1]],
  motion: { def: 'flow', flow: [['seed', 100, 1]] },
  fs: `void main(){ vec3 c = tex(v_uv); vec2 P = gl_FragCoord.xy / (u_size * scaleK()); float s = floor(u_seed);
  float n = vnoise(P + s * 13.1) * (1.0 - u_roughness) + hash(floor(P) + s) * u_roughness - 0.5;
  vec3 cn = vec3(vnoise(P * 1.1 + s + 3.0), vnoise(P * 0.9 + s + 9.0), vnoise(P * 1.05 + s + 17.0)) - 0.5;
  vec3 g = mix(vec3(n), cn, u_color); float l = luma(c); float mid = 1.0 - pow(abs(l - 0.5) * 2.0, 2.0) * 0.7;
  outColor = vec4(clamp(c + g * u_amount * 0.35 * mid, 0.0, 1.0), 1.0); }` });

// ===== ASCII =====
ndef({ id: 'matrix-rain', name: 'Code Rain', cat: 'ASCII', desc: 'Falling green characters trace out the picture.',
  c: [['size', 'Size', 6, 60, 1, 16], ['density', 'Rain density', 0, 1, 0.01, 0.7], ['trail', 'Trail length', 0.05, 1, 0.01, 0.45], ['imageAmt', 'Image strength', 0, 1, 0.01, 0.85], ['color', 'Colour', '#3dff7a'], ['head', 'Head colour', '#e8fff0'], ['background', 'Background', '#020804']],
  glyphs: () => ({ chars: 'アイウエオカキクケコサシスセソタチツテト012345789Z:=*+-<>', font: '"Noto Sans JP", "Hiragino Sans", "Yu Gothic", monospace' }),
  motion: { def: 'flow', clock: true },
  fs: `void main(){ vec2 P = gl_FragCoord.xy; float s = u_size * scaleK(); vec2 cell = vec2(s * 0.7, s); vec2 id = floor(P / cell); vec2 f = fract(P / cell);
  float colSeed = hash(vec2(id.x, 3.0)); float speed = 3.0 + colSeed * 6.0; float rows = u_resolution.y / cell.y;
  float headY = rows - mod(u_clock * speed + colSeed * rows * 3.0 + 1.3, rows * 1.6);
  float dist = id.y - headY; float trail = dist >= 0.0 ? exp(-dist / max(1.0, u_trail * rows * 0.5)) : 0.0;
  trail *= step(1.0 - u_density, hash(vec2(id.x, 11.0)) * 0.6 + 0.4);
  float gi = floor(hash(id + floor(u_clock * (2.0 + colSeed * 4.0)) * 0.13) * u_glyphCount); float g = glyphSample(gi, f);
  float l = luma(texPx((id + 0.5) * cell)); float bright = mix(trail, l * 1.25, u_imageAmt) + trail * 0.6;
  vec3 col = mix(u_color, u_head, smoothstep(1.0, 0.0, dist) * step(0.0, dist));
  outColor = vec4(u_background + col * g * clamp(bright * 1.35, 0.0, 1.5), 1.0); }` });

ndef({ id: 'braille', name: 'Braille', cat: 'ASCII', desc: 'Every cell becomes a 2×4 braille dot pattern.',
  c: [['size', 'Cell size', 4, 40, 0.5, 10], ['threshold', 'Threshold', 0, 1, 0.01, 0.5], ['dither', 'Dither', 0, 1, 0.01, 0.5], ['dot', 'Dot size', 0.2, 1, 0.01, 0.7], ['colorMode', 'Colour', ['Original', 'Single colour'], 1], ['color', 'Dot colour', '#f2f2ee'], ['background', 'Background', '#0c0c0e'], ['invert', 'Invert', false]],
  fs: `void main(){ vec2 P = gl_FragCoord.xy; float s = u_size * scaleK(); vec2 cell = vec2(s, s * 2.0); vec2 id = floor(P / cell); vec2 f = fract(P / cell);
  vec2 sub = floor(f * vec2(2.0, 4.0)); vec2 sf = fract(f * vec2(2.0, 4.0)) - 0.5;
  vec2 sp = (id * cell) + (sub + 0.5) * cell / vec2(2.0, 4.0); vec3 c = texPx(sp); float l = luma(c); if (u_invert > 0.5) l = 1.0 - l;
  float th = u_threshold + (bayer4(id * vec2(2.0, 4.0) + sub) - 0.5) * u_dither;
  float on = step(th, l); float d = length(sf * vec2(1.0, 1.0)); float m = smoothstep(u_dot * 0.45, u_dot * 0.45 - 0.08, d) * on;
  vec3 col = u_colorMode < 0.5 ? c * 1.2 : u_color; outColor = vec4(mix(u_background, col, m), 1.0); }` });
