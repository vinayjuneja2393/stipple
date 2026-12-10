// ---------- DISTORT ----------
const CTR = `vec2 ctr(float x, float y){ return vec2(x, 1.0 - y); }
vec2 toA(vec2 uv){ return uv * aspectVec(); } vec2 fromA(vec2 p){ return p / aspectVec(); }
vec3 texM(vec2 uv){ vec2 m = abs(mod(uv, 2.0) - 1.0); return tex(1.0 - m); }
`;
const centerC = [['centerX', 'Center X', 0, 1, 0.01, 0.5], ['centerY', 'Center Y', 0, 1, 0.01, 0.5]];
const centerH = [['centerX', 'centerY', 'Center']];
def({ id: 'polar-coords', name: 'Polar Coords', cat: 'Distort', desc: 'Wrap the frame into a little planet.',
  c: [['mode', 'Mode', ['Rect to Polar', 'Polar to Rect'], 1], ...centerC, ['zoom', 'Zoom', 0.3, 2, 0.01, 0.5], ['blend', 'Blend', 0, 1, 0.01, 1]], handles: centerH,
  fs: CTR + `void main(){ vec3 src = tex(v_uv); vec2 C = ctr(u_centerX, u_centerY); vec2 p = toA(v_uv - C); vec3 c;
  float maxR = length(max(C, 1.0 - C) * aspectVec()) * u_zoom;
  if (u_mode < 0.5){ float ang = v_uv.x * TAU - PI; float r = v_uv.y * maxR; c = tex(clamp(C + fromA(vec2(cos(ang), sin(ang))*r), 0.001, 0.999)); }
  else { float a = (atan(p.y, p.x) + PI) / TAU; float r = length(p) / maxR;
    c = tex(clamp(vec2(a, r), 0.001, 0.999));
    float seam = min(a, 1.0 - a); if (seam < 0.02) c = mix(tex(clamp(vec2(1.0 - a, r), 0.001, 0.999)), c, seam/0.02*0.5 + 0.5); }
  outColor = vec4(mix(src, c, u_blend), 1.0); }` });

def({ id: 'mirror', name: 'Mirror', cat: 'Distort', desc: 'Reflect the frame across an axis.',
  c: [['mode', 'Mode', ['Left / Right', 'Top / Bottom', 'Quad', 'Custom Angle'], 0], ['side', 'Keep Side', ['First', 'Second'], 0], ['position', 'Position', 0, 1, 0.01, 0.5], ['angle', 'Angle', 0, 360, 1, 45], ['seam', 'Seam Glow', 0, 1, 0.01, 0], ['amount', 'Amount', 0, 1, 0.01, 1]],
  fs: `void main(){ vec3 src = tex(v_uv); vec2 uv = v_uv; int m = int(u_mode + 0.5); float s = u_side > 0.5 ? -1.0 : 1.0; float seamD = 1.0;
  if (m == 0 || m == 2){ float d = (uv.x - u_position) * s; if (d > 0.0) uv.x = u_position - d * s; seamD = abs(v_uv.x - u_position); }
  if (m == 1 || m == 2){ float d = (uv.y - (1.0 - u_position)) * -s; if (d > 0.0) uv.y = (1.0 - u_position) + d * s; seamD = min(seamD, abs(v_uv.y - (1.0 - u_position))); }
  if (m == 3){ vec2 n = vec2(cos(radians(u_angle)), sin(radians(u_angle))); vec2 p = toA0(v_uv); float d = dot(p, n) * s; if (d > 0.0) p -= 2.0*d*n*s; uv = p / aspectVec() + 0.5; seamD = abs(d)/aspectVec().x; }
  vec3 c = tex(clamp(uv, 0.0, 1.0)) + vec3(1.0) * exp(-seamD*120.0) * u_seam;
  outColor = vec4(mix(src, clamp(c,0.,1.), u_amount), 1.0); }`.replace('void main', 'vec2 toA0(vec2 uv){ return (uv - 0.5) * aspectVec(); }\nvoid main') });

def({ id: 'twirl', name: 'Twirl', cat: 'Distort', desc: 'Swirl the image around a point.',
  c: [['amount', 'Amount', 0, 1, 0.01, 0.6], ['radius', 'Radius', 0.05, 1.5, 0.01, 0.7], ['direction', 'Direction', ['Clockwise', 'Counter-clockwise'], 0], ['softness', 'Softness', 0, 1, 0.01, 0.5], ...centerC], handles: centerH,
  motion: { def: 'breathe', swell: [['amount', 0.3]], flow: [['amount', 0.2], ['radius', 0.15]] },
  fs: CTR + `void main(){ vec2 C = ctr(u_centerX, u_centerY); vec2 p = toA(v_uv - C); float r = length(p);
  float f = clamp(1.0 - r / u_radius, 0.0, 1.0); f = mix(f*f, smoothstep(0.0, 1.0, f), u_softness);
  float a = f * u_amount * 6.0 * (u_direction > 0.5 ? -1.0 : 1.0);
  outColor = vec4(texM(C + fromA(rot(a) * p)), 1.0); }` });

def({ id: 'bulge', name: 'Bulge', cat: 'Distort', desc: 'Bulge or pinch around a point.',
  c: [['mode', 'Mode', ['Bulge', 'Pinch'], 0], ['strength', 'Strength', 0, 1, 0.01, 0.7], ['radius', 'Radius', 0.05, 1.5, 0.01, 0.6], ['softness', 'Softness', 0, 1, 0.01, 0.5], ...centerC], handles: centerH,
  fs: CTR + `void main(){ vec2 C = ctr(u_centerX, u_centerY); vec2 p = toA(v_uv - C); float r = length(p) / u_radius;
  vec2 q = p;
  if (r < 1.0){ float k = u_mode < 0.5 ? pow(r, 1.0 + u_strength*1.4) / max(r, 1e-4) : pow(r, 1.0 / (1.0 + u_strength*1.4)) / max(r, 1e-4);
    float edge = mix(1.0, smoothstep(1.0, 0.6, r), u_softness); q = mix(p, p*k, edge); }
  outColor = vec4(texM(C + fromA(q)), 1.0); }` });

def({ id: 'fisheye', name: 'Fisheye', cat: 'Distort', desc: 'Wide-angle barrel lens with fringing.',
  c: [['amount', 'Field of View', 0, 1, 0.01, 0.6], ['mode', 'Mode', ['Full Frame', 'Pincushion', 'Circular'], 0], ['zoom', 'Zoom', 0.5, 2, 0.01, 1], ['vignette', 'Vignette', 0, 1, 0.01, 0.35], ['chroma', 'Fringing', 0, 1, 0.01, 0.25], ['blend', 'Blend', 0, 1, 0.01, 1]],
  fs: CTR + `vec2 lens(vec2 p, float k){ float r2 = dot(p, p); int m = int(u_mode + 0.5); float s = m == 1 ? 1.0 - k*r2*0.6 : 1.0 + k*r2*1.2; return p / s * (m == 1 ? 1.0 : 1.0 + k*0.3) / u_zoom; }
void main(){ vec3 src = tex(v_uv); vec2 a = aspectVec(); vec2 p = (v_uv - 0.5) * a / max(a.x, 1.0) * 2.0; int m = int(u_mode + 0.5);
  float k = u_amount * 1.2;
  vec2 pr = lens(p, k*(1.0 + u_chroma*0.08)), pg = lens(p, k), pb = lens(p, k*(1.0 - u_chroma*0.08));
  vec2 f = max(a.x, 1.0) / a * 0.5;
  vec3 c = vec3(texM(pr*f + 0.5).r, texM(pg*f + 0.5).g, texM(pb*f + 0.5).b);
  if (m == 2) c *= 1.0 - smoothstep(0.98, 1.0, length(p));
  c *= mix(1.0, smoothstep(1.6, 0.6, length(p)), u_vignette);
  outColor = vec4(mix(src, c, u_blend), 1.0); }` });

def({ id: 'turbulent-displace', name: 'Liquid Warp', cat: 'Distort', desc: 'Turbulent liquid displacement.',
  c: [['amount', 'Amount', 0, 1, 0.01, 0.5], ['scale', 'Scale', 5, 100, 1, 40], ['complexity', 'Complexity', 1, 8, 1, 4]],
  motion: { def: 'flow', flow: [['amount', 0.15]], clock: true },
  fs: CTR + `float tfbm(vec2 p, int oct){ float s = 0.0, a = 0.5; for (int i=0;i<8;i++){ if (i>=oct) break; s += a*vnoise(p); p = p*2.03 + 7.1; a *= 0.5; } return s; }
void main(){ vec2 p = toA(v_uv) * (105.0 - u_scale) * 0.06 + u_clock*0.2; int o = int(u_complexity + 0.5);
  vec2 q = vec2(tfbm(p, o), tfbm(p + 5.2, o)); vec2 r = vec2(tfbm(p + 4.0*q + 1.7, o), tfbm(p + 4.0*q + 9.2, o));
  outColor = vec4(texM(v_uv + (r - 0.5) * u_amount * 0.25), 1.0); }` });

def({ id: 'displace', name: 'Warp', cat: 'Distort', desc: 'Smooth sine-wave warp.',
  c: [['amount', 'Amount', 0, 1, 0.01, 0.5], ['scaleX', 'Scale X', 0, 1, 0.01, 0.5], ['scaleY', 'Scale Y', 0, 1, 0.01, 0.5]],
  fs: CTR + `void main(){ vec2 uv = v_uv; vec2 o = vec2(sin(uv.y * (2.0 + u_scaleY*20.0) + sin(uv.x*3.0)), cos(uv.x * (2.0 + u_scaleX*20.0) + cos(uv.y*2.0))) * u_amount * 0.05;
  outColor = vec4(texM(uv + o), 1.0); }` });

def({ id: 'tile-crush', name: 'Broken Tiles', cat: 'Distort', desc: 'Shattered tiles, each a scaled copy.',
  c: [['hScale', 'H Scale', 0, 1, 0.01, 0.7], ['vScale', 'V Scale', 0, 1, 0.01, 0.7], ['tileSize', 'Tile Size', 4, 120, 1, 40], ['rotation', 'Rotation', 0, 180, 1, 0]],
  motion: { def: 'breathe', swell: [['rotation', 0.15]] },
  fs: CTR + `void main(){ float s = u_tileSize * scaleK() * 2.0; vec2 P = gl_FragCoord.xy; vec2 id = floor(P/s); vec2 f = fract(P/s) - 0.5;
  vec2 h = hash2(id); float a = (h.x - 0.5) * radians(u_rotation);
  vec2 q = rot(a) * f;
  vec2 uv = (id + 0.5) * s / u_resolution + q * vec2(s / u_resolution.x * (1.0 + u_hScale*3.0*h.y), s / u_resolution.y * (1.0 + u_vScale*3.0*h.x));
  uv = mix(uv, 0.5 + (v_uv - 0.5) * (1.0 - 0.3*h.y), 0.35);
  vec3 c = texM(uv);
  c *= 1.0 - 0.25 * smoothstep(0.42, 0.5, max(abs(f.x), abs(f.y)));
  outColor = vec4(c, 1.0); }` });

def({ id: 'glass-warp', name: 'Glass Warp', cat: 'Distort', desc: 'Look through textured glass.',
  c: [['amount', 'Amount', 0, 1, 0.01, 0.5], ['scale', 'Scale', 5, 100, 1, 40], ['type', 'Type', ['Ripple', 'Wobble', 'Prism', 'Frosted'], 0]],
  fs: CTR + `void main(){ vec2 p = toA(v_uv) * (105.0 - u_scale) * 0.15; int t = int(u_type + 0.5); vec2 o;
  if (t == 0) o = vec2(sin(p.y*3.0 + sin(p.x)), cos(p.x*3.0 + cos(p.y)));
  else if (t == 1) o = vec2(vnoise(p) - 0.5, vnoise(p + 9.0) - 0.5) * 2.0;
  else if (t == 2){ vec2 c = floor(p*0.8); o = (hash2(c) - 0.5) * 2.0; }
  else o = (hash2(gl_FragCoord.xy) - 0.5) * 2.0 * 0.6 + (vec2(vnoise(p*3.0), vnoise(p*3.0 + 4.0)) - 0.5);
  vec2 off = o * u_amount * 0.03;
  vec3 c = t == 2 ? vec3(texM(v_uv + off*1.1).r, texM(v_uv + off).g, texM(v_uv + off*0.9).b) : texM(v_uv + off);
  outColor = vec4(c, 1.0); }` });

def({ id: 'motion-blur', name: 'Motion Blur', cat: 'Distort', desc: 'Linear, radial or zoom motion blur.',
  c: [['type', 'Blur Type', ['Linear', 'Radial', 'Zoom'], 0], ['style', 'Blur Style', ['Gaussian', 'Ghost', 'Box'], 0], ['amount', 'Amount', 0, 1, 0.01, 0.5], ['direction', 'Direction', 0, 360, 1, 0], ...centerC, ['mix', 'Mix', 0, 1, 0.01, 1]], handles: centerH,
  fs: CTR + `void main(){ vec3 src = tex(v_uv); int t = int(u_type + 0.5), st = int(u_style + 0.5); vec2 C = ctr(u_centerX, u_centerY);
  vec3 acc = vec3(0); float ws = 0.0;
  for (int i = 0; i < 48; i++){ float f = float(i)/47.0 - 0.5; float w = st == 0 ? exp(-f*f*8.0) : st == 1 ? (mod(float(i), 8.0) < 0.5 ? 1.0 : 0.05) : 1.0;
    vec2 uv;
    if (t == 0){ vec2 d = vec2(cos(radians(u_direction)), sin(radians(u_direction))); uv = v_uv + d * f * u_amount * 0.15; }
    else if (t == 1){ vec2 p = toA(v_uv - C); uv = C + fromA(rot(f * u_amount * 0.6) * p); }
    else uv = C + (v_uv - C) * (1.0 + f * u_amount * 0.4);
    acc += texM(uv) * w; ws += w; }
  outColor = vec4(mix(src, acc/ws, u_mix), 1.0); }` });

def({ id: 'fractal', name: 'Fractal', cat: 'Distort', desc: 'Infinite zooming copies of the frame.',
  c: [['steps', 'Depth', 2, 32, 1, 12], ['rotation', 'Rotation', 0, 360, 1, 180], ['scale', 'Scale', 0.4, 0.99, 0.01, 0.9], ['opacity', 'Opacity', 0.2, 1, 0.01, 1], ['fade', 'Fade', 0.2, 1, 0.01, 1], ['spin', 'Spin', -180, 180, 1, 0], ['shadow', 'Edge Shadow', 0, 1, 0.01, 0.25], ...centerC], handles: centerH,
  motion: { def: 'flow', swell: [['scale', 0.06]], flow: [['rotation', 0.5, 30]] },
  fs: CTR + `void main(){ vec2 C = ctr(u_centerX, u_centerY); vec3 col = tex(v_uv); int n = int(u_steps + 0.5);
  float rotStep = radians(u_rotation) / max(u_steps, 1.0) + radians(u_spin)*0.02;
  for (int i = 1; i < 32; i++){ if (i >= n) break; float fi = float(i); float s = pow(u_scale, fi); float a = rotStep * fi;
    vec2 p = rot(-a) * toA(v_uv - C) / s; vec2 uv = C + fromA(p);
    vec2 d = abs(uv - 0.5);
    if (d.x < 0.5 && d.y < 0.5){ float edge = smoothstep(0.5, 0.47, max(d.x, d.y));
      vec3 c = tex(uv) * mix(1.0, pow(u_fade, fi*0.15), 1.0);
      float sh = 1.0 - u_shadow * (1.0 - smoothstep(0.5, 0.44, max(d.x, d.y)));
      col = mix(col * (1.0 - u_shadow*0.3*edge), c * sh, edge * u_opacity); } }
  outColor = vec4(col, 1.0); }` });

def({ id: 'repeater', name: 'Repeater', cat: 'Distort', desc: 'Grid of repeated copies.',
  c: [['cols', 'Columns', 1, 10, 1, 3], ['rows', 'Rows', 1, 10, 1, 3], ['gap', 'Gap', 0, 20, 1, 2], ['mirror', 'Mirror', ['None', 'Horizontal', 'Vertical', 'Both'], 0], ['zoom', 'Zoom', 0.5, 1.5, 0.01, 1]],
  fs: `void main(){ vec2 g = vec2(u_cols, u_rows); vec2 q = v_uv * g; vec2 id = floor(q); vec2 f = fract(q);
  int m = int(u_mirror + 0.5); if ((m == 1 || m == 3) && mod(id.x, 2.0) > 0.5) f.x = 1.0 - f.x; if ((m == 2 || m == 3) && mod(id.y, 2.0) > 0.5) f.y = 1.0 - f.y;
  vec2 gp = u_gap * scaleK() * g / u_resolution; vec2 inner = (f - 0.5) / (1.0 - gp*2.0) + 0.5;
  vec3 c = (inner.x < 0.0 || inner.y < 0.0 || inner.x > 1.0 || inner.y > 1.0) ? vec3(0.04) : tex(0.5 + (inner - 0.5) / u_zoom);
  outColor = vec4(c, 1.0); }` });

def({ id: 'motion-tile', name: 'Mirror Tiles', cat: 'Distort', desc: 'Seamless mirrored tiling.',
  c: [['tileScale', 'Tile Size', 0.01, 1, 0.01, 0.4], ['mirror', 'Mirror', ['None', 'Horizontal', 'Vertical', 'Both'], 3], ['phaseX', 'Offset X', 0, 1, 0.01, 0], ['phaseY', 'Offset Y', 0, 1, 0.01, 0]],
  fs: `void main(){ vec2 q = (v_uv - 0.5) / max(u_tileScale, 0.01) + 0.5 + vec2(u_phaseX, u_phaseY); vec2 id = floor(q); vec2 f = fract(q); int m = int(u_mirror + 0.5);
  if ((m == 1 || m == 3) && mod(id.x, 2.0) > 0.5) f.x = 1.0 - f.x; if ((m == 2 || m == 3) && mod(id.y, 2.0) > 0.5) f.y = 1.0 - f.y;
  outColor = vec4(tex(f), 1.0); }` });

def({ id: 'optics-comp', name: 'Lens Distort', cat: 'Distort', desc: 'Barrel or pincushion lens distortion.',
  c: [['amount', 'Amount', 0, 1, 0.01, 0.5], ['reverse', 'Mode', ['Compensate', 'Reverse'], 0], ...centerC], handles: centerH,
  fs: CTR + `void main(){ vec2 C = ctr(u_centerX, u_centerY); vec2 p = toA(v_uv - C); float r2 = dot(p, p); float k = u_amount * (u_reverse > 0.5 ? -0.6 : 0.6);
  vec2 q = p * (1.0 + k * r2) / (1.0 + max(k, 0.0)*0.25);
  outColor = vec4(texM(C + fromA(q)), 1.0); }` });

def({ id: 'reeded-glass', name: 'Reeded Glass', cat: 'Distort', desc: 'Fluted glass panel with dispersion.',
  c: [['glassType', 'Glass Type', ['Reeded', 'Fluted', 'Prism'], 1], ['thickness', 'Thickness', 0, 1, 0.01, 0.04], ['ribWidth', 'Rib Width', 14, 240, 1, 40], ['angle', 'Angle', 0, 180, 1, 0], ['distortion', 'Distortion', 0, 0.6, 0.01, 0.29], ['glassFrom', 'Glass From', 0, 1, 0.01, 0], ['glassTo', 'Glass To', 0, 1, 0.01, 1], ['softness', 'Softness', 0, 1, 0.01, 0], ['shine', 'Shine', 0, 1, 0.01, 0.4], ['dispersion', 'Dispersion', 0, 1, 0.01, 0.67], ['frost', 'Frost', 0, 1, 0.01, 0], ['blendMode', 'Blend Mode', ['Normal', 'Screen', 'Multiply', 'Overlay', 'Soft Light'], 0]],
  motion: { def: 'breathe', swell: [['distortion', 0.2]], flow: [['angle', 0.08]] },
  fs: `void main(){ vec3 src = tex(v_uv); float k = scaleK(); vec2 P = gl_FragCoord.xy - u_resolution*0.5;
  vec2 q = rot(radians(u_angle)) * P; float w = u_ribWidth * k; float f = fract(q.x / w); float x = f*2.0 - 1.0; int t = int(u_glassType + 0.5);
  float slope = t == 0 ? x : t == 1 ? x / sqrt(max(1.0 - x*x*0.98, 0.02)) * 0.5 : sign(x) * 0.8 - x*0.3;
  vec2 dir = rot(-radians(u_angle)) * vec2(1.0, 0.0);
  vec2 off = dir * slope * u_distortion * w / u_resolution * 1.4;
  float d = u_dispersion * 0.35;
  vec3 c = vec3(tex(v_uv + off*(1.0 + d)).r, tex(v_uv + off).g, tex(v_uv + off*(1.0 - d)).b);
  if (u_frost > 0.0) c = mix(c, discBlur(u_texture, v_uv + off, u_frost*8.0*k), u_frost);
  c *= 1.0 - u_thickness * 2.0 * (1.0 - abs(x)) * 0.0 + u_thickness*(-0.6)*pow(abs(x), 6.0);
  c += vec3(1.0) * pow(max(0.0, 1.0 - abs(x - 0.35)*4.0), 3.0) * u_shine * 0.35;
  vec3 b = blendMode(src, c, u_blendMode == 4.0 ? 8.0 : u_blendMode);
  float along = dot(v_uv - 0.5, vec2(1.0, 0.0)) + 0.5; float soft = max(u_softness*0.2, 0.002);
  float m = smoothstep(u_glassFrom - soft, u_glassFrom + soft, v_uv.x) * (1.0 - smoothstep(u_glassTo - soft, u_glassTo + soft, v_uv.x));
  outColor = vec4(mix(src, clamp(b,0.,1.), m), 1.0); }` });

def({ id: 'motion-trails', name: 'Motion Trails', cat: 'Distort', desc: 'Echoed copies trailing behind.',
  c: [['amount', 'Amount', 0, 1, 0.01, 0.6], ['direction', 'Direction', 0, 360, 1, 0], ['gap', 'Gap', 2, 40, 1, 8], ['decay', 'Decay', 0.1, 1, 0.01, 0.6], ['blendMode', 'Blend Mode', ['Screen', 'Lighten', 'Overlay', 'Multiply', 'Normal'], 1]],
  fs: `void main(){ vec3 c = tex(v_uv); vec2 d = vec2(cos(radians(u_direction)), sin(radians(u_direction))) * u_gap * scaleK() / u_resolution;
  int bm = int(u_blendMode + 0.5); float mode = bm == 0 ? 1.0 : bm == 1 ? 5.0 : bm == 2 ? 3.0 : bm == 3 ? 2.0 : 0.0;
  float w = 1.0;
  for (int i = 1; i <= 10; i++){ w *= u_decay; vec3 s = tex(v_uv - d * float(i)); c = mix(c, blendMode(c, s, mode), w * u_amount); }
  outColor = vec4(c, 1.0); }` });

def({ id: 'wave', name: 'Wave', cat: 'Distort', desc: 'Wavy displacement in many shapes.',
  c: [['style', 'Style', ['Horizontal', 'Vertical', 'Radial', 'Diagonal'], 0], ['waveType', 'Wave Type', ['Sine', 'Square', 'Triangle', 'Sawtooth', 'Semicircle', 'Noise'], 0], ['amount', 'Amount', 0, 1, 0.01, 0.4], ['frequency', 'Frequency', 5, 60, 1, 20], ['speed', 'Speed', 0, 6, 0.1, 1]],
  motion: { def: 'flow', swell: [['amount', 0.2]], clock: true },
  fs: CTR + `float wv(float x){ int t = int(u_waveType + 0.5); float f = fract(x / TAU);
  if (t == 0) return sin(x); if (t == 1) return sign(sin(x)); if (t == 2) return 1.0 - 4.0*abs(f - 0.5); if (t == 3) return f*2.0 - 1.0; if (t == 4) return sqrt(max(0.0, 1.0 - pow(f*2.0 - 1.0, 2.0)))*2.0 - 1.0; return vnoise(vec2(x, 0.5))*2.0 - 1.0; }
void main(){ vec2 uv = v_uv; float t = u_clock * u_speed * 2.0; int s = int(u_style + 0.5); float a = u_amount * 0.04;
  if (s == 0) uv.x += wv(uv.y * u_frequency + t) * a;
  else if (s == 1) uv.y += wv(uv.x * u_frequency + t) * a;
  else if (s == 2){ vec2 p = toA(uv - 0.5); float r = length(p); uv += fromA(normalize(p + 1e-5) * wv(r * u_frequency * 2.0 - t) * a); }
  else uv += vec2(1.0, -1.0) * wv((uv.x + uv.y) * u_frequency + t) * a * 0.7;
  outColor = vec4(texM(uv), 1.0); }` });

def({ id: 'ripple', name: 'Ripple', cat: 'Distort', desc: 'Water-drop ripples from a point.',
  c: [['amplitude', 'Amplitude', 0, 60, 0.1, 20], ['frequency', 'Rings', 2, 80, 0.1, 19], ['decay', 'Falloff', 0, 1, 0.01, 0.51], ['turbulence', 'Turbulence', 0, 1, 0.01, 0], ['turbulenceScale', 'Turbulence scale', 0, 1, 0.01, 0.36], ['shine', 'Shine', 0, 1, 0.01, 0.61], ['speed', 'Speed', 0, 3, 0.01, 1.83], ...centerC], handles: centerH,
  motion: { def: 'flow', swell: [['amplitude', 0.2]], clock: true },
  fs: CTR + `void main(){ vec2 C = ctr(u_centerX, u_centerY); vec2 p = toA(v_uv - C);
  p += (vec2(vnoise(p*(2.0 + u_turbulenceScale*20.0)), vnoise(p*(2.0 + u_turbulenceScale*20.0) + 7.0)) - 0.5) * u_turbulence * 0.2;
  float r = length(p); float ph = r * u_frequency * 3.0 - u_clock * u_speed * 4.0;
  float fall = exp(-r * u_decay * 5.0);
  float h = sin(ph) * fall; float dh = cos(ph) * fall;
  vec2 off = normalize(p + 1e-5) * dh * u_amplitude * scaleK() / u_resolution.y * 0.8;
  vec3 c = texM(v_uv + off);
  c += vec3(1.0) * pow(max(0.0, dh), 6.0) * u_shine * 0.5 * fall;
  outColor = vec4(clamp(c,0.,1.), 1.0); }` });

def({ id: 'kaleidoscope', name: 'Symmetry', cat: 'Distort', desc: 'Kaleidoscope symmetry.',
  c: [['style', 'Style', ['Classic', 'Bloom'], 0], ['segments', 'Segments', 2, 16, 1, 8], ['rotation', 'Rotation', 0, 360, 1, 0], ['zoom', 'Zoom %', 0.2, 2, 0.01, 1.4], ['sourceAngle', 'Source Angle', 0, 360, 1, 0], ...centerC], handles: centerH,
  motion: { def: 'flow', swell: [['zoom', 0.15]], flow: [['rotation', 0.5, 24]] },
  fs: CTR + `void main(){ vec2 C = ctr(u_centerX, u_centerY); vec2 p = rot(radians(u_rotation)) * toA(v_uv - C);
  float a = atan(p.y, p.x), r = length(p); float seg = TAU / u_segments;
  a = mod(a, seg); a = abs(a - seg*0.5);
  if (u_style > 0.5) r = r * (1.0 + 0.25*sin(a*u_segments*2.0));
  a += radians(u_sourceAngle);
  vec2 q = vec2(cos(a), sin(a)) * r / u_zoom;
  outColor = vec4(texM(C + fromA(q)), 1.0); }` });

def({ id: 'frosted-glass', name: 'Frosted Glass', cat: 'Distort', desc: 'Diffuse frosted glass.',
  c: [['amount', 'Amount', 0, 1, 0.01, 0.5], ['scale', 'Scale', 5, 100, 1, 40], ['type', 'Type', ['Frosted', 'Caustic', 'Crystalline'], 0]],
  fs: CTR + `void main(){ int t = int(u_type + 0.5); vec2 P = gl_FragCoord.xy; vec2 off;
  float sc = (105.0 - u_scale) * 0.08;
  if (t == 0) off = (hash2(P) - 0.5) * 2.0 + (vec2(vnoise(P*0.05*sc/4.0), vnoise(P*0.05*sc/4.0 + 3.0)) - 0.5);
  else if (t == 1){ vec2 q = toA(v_uv)*sc*2.0; off = vec2(sin(q.y*2.0 + sin(q.x*3.0)), cos(q.x*2.0 + cos(q.y*3.0))); }
  else { vec2 q = toA(v_uv)*sc*1.5; off = (voronoiCenter(q, 1.0) - q) * 1.5; }
  vec3 c = texM(v_uv + off * u_amount * 0.02);
  if (t == 0) c = mix(c, discBlur(u_texture, v_uv, u_amount*6.0*scaleK()), 0.5);
  outColor = vec4(c, 1.0); }` });

def({ id: 'bubble-wrap', name: 'Bubble Wrap', cat: 'Distort', desc: 'Refracting plastic bubbles.',
  c: [['size', 'Bubble size', 10, 120, 1, 38], ['refraction', 'Refraction', 0, 1, 0.01, 0.55], ['dome', 'Dome fill', 0.4, 1, 0.01, 0.85], ['specular', 'Highlight', 0, 1, 0.01, 0.7], ['rim', 'Rim shadow', 0, 1, 0.01, 0.35], ['stagger', 'Stagger rows', 0, 1, 1, 1], ['blend', 'Blend', 0, 1, 0.01, 1]],
  fs: `void main(){ vec3 src = tex(v_uv); float s = u_size * scaleK(); vec2 P = gl_FragCoord.xy / s;
  float row = floor(P.y); if (u_stagger > 0.5) P.x += mod(row, 2.0) * 0.5;
  vec2 f = fract(P) - 0.5; float r = length(f) / (0.5 * u_dome);
  vec3 c = src;
  if (r < 1.0){ float z = sqrt(1.0 - r*r); vec2 n = f / (0.5*u_dome); vec2 off = -n * (1.0 - z) * u_refraction * s / u_resolution * 1.5;
    c = tex(v_uv + off) * (1.0 - u_rim * 0.5 * pow(r, 4.0));
    c += vec3(1.0) * pow(max(0.0, dot(normalize(vec3(n, z)), normalize(vec3(-0.4, 0.5, 0.8)))), 30.0) * u_specular; }
  else c *= 0.92;
  outColor = vec4(mix(src, clamp(c,0.,1.), u_blend), 1.0); }` });

def({ id: 'flow-warp', name: 'Flow Warp', cat: 'Distort', desc: 'Pixels dragged along a flowing field.',
  c: [['strength', 'Strength', 0, 90, 0.5, 26], ['scale', 'Field scale', 0.4, 8, 0.05, 2.4], ['streak', 'Streak', 0, 1, 0.01, 0.55], ['curl', 'Curl', 0, 1, 0.01, 0.7], ['seed', 'Pattern', 1, 12, 1, 2], ['blend', 'Blend', 0, 1, 0.01, 1]],
  motion: { def: 'flow', swell: [['strength', 0.2]], flow: [['seed', 0.12], ['strength', 0.1]] },
  fs: CTR + `vec2 field(vec2 p){ float e = 0.01; float n = fbm3(p), nx = fbm3(p + vec2(e, 0)), ny = fbm3(p + vec2(0, e)); vec2 g = vec2(nx - n, ny - n)/e; return normalize(mix(g, vec2(g.y, -g.x), u_curl) + 1e-4); }
void main(){ vec3 src = tex(v_uv); vec2 uv = v_uv; vec3 acc = vec3(0); float ws = 0.0; float stepL = u_strength * scaleK() / u_resolution.y / 8.0;
  for (int i = 0; i < 12; i++){ vec2 d = field(toA(uv) * u_scale + u_seed * 3.3); uv -= fromA(d) * stepL; float w = mix(i == 11 ? 1.0 : 0.0, 1.0, u_streak); acc += tex(uv) * w; ws += w; }
  outColor = vec4(mix(src, acc / ws, u_blend), 1.0); }` });

def({ id: 'melt', name: 'Melt', cat: 'Distort', desc: 'The image melts and drips downwards.',
  c: [['amount', 'Melt', 0, 1, 0.01, 0.55], ['reach', 'Melting band', 0.05, 1, 0.01, 0.3], ['drips', 'Drips', 0, 1, 0.01, 0.55], ['scale', 'Column width', 0.3, 3, 0.01, 1], ['gloss', 'Gloss', 0, 1, 0.01, 0.6], ['shadow', 'Drip shadow', 0, 1, 0.01, 0.6], ['seed', 'Seed', 0, 100, 1, 7]],
  motion: { def: 'breathe', swell: [['amount', 0.25]], flow: [['amount', 0.15], ['reach', 0.08]] },
  fs: `float dripLen(float x){ float cols = 40.0 / u_scale; float n = vnoise(vec2(x * cols, u_seed)); float d = pow(hash(vec2(floor(x*cols*2.0), u_seed + 3.0)), 4.0) * u_drips; return (n * 0.6 + d) * u_amount; }
void main(){ vec2 uv = v_uv; float L = dripLen(uv.x) * u_reach * 1.6;
  float top = 1.0; float band = smoothstep(1.0 - u_reach*1.5, 1.0, uv.y);
  float dy = L * (0.4 + 0.6*smoothstep(0.0, 1.0, 1.0 - uv.y + L));
  vec2 s = vec2(uv.x, uv.y + dy);
  vec3 c = tex(clamp(s, 0.0, 1.0));
  float edge = abs(dripLen(uv.x + 0.002) - dripLen(uv.x - 0.002)) * 40.0;
  c *= 1.0 - clamp(edge, 0.0, 1.0) * u_shadow * 0.35 * step(0.001, L);
  float gl = pow(max(0.0, 1.0 - abs(fract(uv.x*40.0/u_scale) - 0.35)*4.0), 4.0) * step(0.001, L) * smoothstep(0.0, 0.2, dy);
  c += gl * u_gloss * 0.25;
  outColor = vec4(clamp(c,0.,1.), 1.0); }` });

def({ id: 'silk', name: 'Silk', cat: 'Distort', desc: 'Printed on rippling silk fabric.',
  c: [['wind', 'Fold depth', 0, 2.5, 0.01, 1], ['scale', 'Fold size', 0.3, 3, 0.01, 0.55], ['speed', 'Speed', 0, 2, 0.01, 0.4], ['phase', 'Wave phase', 0, 6.283, 0.01, 0], ['light', 'Light angle', 0, 360, 1, 135], ['shade', 'Shading', 0, 1.5, 0.01, 1], ['sheen', 'Sheen', 0, 1, 0.01, 0.45]],
  motion: { def: 'flow', swell: [['wind', 0.25]], flow: [['light', 0.1]], clock: true },
  fs: CTR + `float hgt(vec2 p, float t){ return sin(p.x*1.3 + p.y*0.6 + t) * 0.6 + sin(p.x*0.7 - p.y*1.7 + t*0.7 + 1.3) * 0.4 + sin(p.x*2.3 + p.y*2.1 - t*1.3)*0.15; }
void main(){ float t = u_clock * u_speed * 2.0 + u_phase; vec2 p = toA(v_uv) * 6.0 / u_scale;
  float e = 0.02; float h = hgt(p, t); vec2 g = vec2(hgt(p + vec2(e,0), t) - h, hgt(p + vec2(0,e), t) - h) / e;
  vec2 uv = v_uv + g * u_wind * 0.01;
  vec3 n = normalize(vec3(-g * u_wind * 0.3, 1.0)); vec3 L = normalize(vec3(cos(radians(u_light)), sin(radians(u_light)), 0.8));
  float diff = dot(n, L); vec3 c = texM(uv) * mix(1.0, 0.5 + diff*0.7, u_shade);
  c += pow(max(0.0, dot(reflect(-L, n), vec3(0,0,1))), 16.0) * u_sheen * 0.5;
  outColor = vec4(clamp(c,0.,1.), 1.0); }` });

def({ id: 'liquid-glass', name: 'Liquid Glass', cat: 'Distort', desc: 'An Apple-style liquid glass pill over your image.',
  c: [...centerC, ['width', 'Width', 0.05, 1, 0.01, 0.55], ['height', 'Height', 0.05, 1, 0.01, 0.22], ['roundness', 'Roundness', 0, 1, 0.01, 1], ['refraction', 'Refraction', 0, 2, 0.01, 1], ['magnify', 'Magnify', 0.8, 1.6, 0.01, 1.07], ['frost', 'Frost', 0, 1, 0.01, 0], ['dispersion', 'Dispersion', 0, 1, 0.01, 0.5], ['rim', 'Rim light', 0, 1.5, 0.01, 0.8], ['shadow', 'Shadow', 0, 1, 0.01, 0.5]], handles: [['centerX', 'centerY', 'Glass']],
  motion: { def: 'flow', swell: [['refraction', 0.3], ['width', 0.08]], flow: [['centerX', 0.15]] },
  fs: CTR + `void main(){ vec3 src = tex(v_uv); vec2 C = ctr(u_centerX, u_centerY); vec2 a = aspectVec();
  vec2 p = (v_uv - C) * a; vec2 b = vec2(u_width*a.x, u_height) * 0.5; float r = min(b.x, b.y) * u_roundness;
  float d = sdRoundBox(p, b, r);
  float sh = (1.0 - smoothstep(-0.01, 0.06, sdRoundBox(p + vec2(0.0, 0.015), b, r))) * u_shadow * 0.35;
  vec3 c = src * (1.0 - sh * step(0.0, d));
  if (d < 0.0){
    float edge = clamp(-d / (min(b.x, b.y)*0.6), 0.0, 1.0); float bend = pow(1.0 - edge, 3.0);
    vec2 nrm = normalize(vec2(sdRoundBox(p + vec2(0.002, 0), b, r) - d, sdRoundBox(p + vec2(0, 0.002), b, r) - d) + 1e-5);
    vec2 q = p / u_magnify - nrm * bend * u_refraction * 0.08;
    vec2 uv = C + q / a; float disp = u_dispersion * 0.012 * bend;
    vec3 g = vec3(tex(uv + nrm/a*disp).r, tex(uv).g, tex(uv - nrm/a*disp).b);
    if (u_frost > 0.0) g = mix(g, discBlur(u_texture, uv, u_frost*14.0*scaleK()), u_frost);
    g = g * 1.04 + 0.02;
    g += vec3(1.0) * pow(1.0 - edge, 10.0) * u_rim * (0.4 + 0.6*max(0.0, dot(nrm, normalize(vec2(-0.6, 0.8)))));
    c = mix(c, g, smoothstep(0.0, -0.003, d));
  }
  outColor = vec4(clamp(c,0.,1.), 1.0); }` });

def({ id: 'loupe', name: 'Loupe', cat: 'Distort', desc: 'A magnifying glass over your image.',
  c: [['centerX', 'Center X', 0, 1, 0.01, 0.55], ['centerY', 'Center Y', 0, 1, 0.01, 0.55], ['radius', 'Lens size', 0.05, 0.6, 0.01, 0.22], ['zoom', 'Magnification', 1, 6, 0.01, 2.4], ['edge', 'Edge bend', 0, 1, 0.01, 0.6], ['fringe', 'Colour fringe', 0, 1, 0.01, 0.5], ['rim', 'Rim light', 0, 1, 0.01, 0.7], ['shadow', 'Shadow', 0, 1, 0.01, 0.5], ['outside', 'Dim outside', 0, 1, 0.01, 0], ['blend', 'Blend', 0, 1, 0.01, 1]], handles: [['centerX', 'centerY', 'Loupe']],
  fs: CTR + `void main(){ vec3 src = tex(v_uv); vec2 C = ctr(u_centerX, u_centerY); vec2 p = toA(v_uv - C); float r = length(p) / u_radius;
  vec3 c = src * (1.0 - u_outside * 0.6);
  c *= 1.0 - (1.0 - smoothstep(1.0, 1.25, length(p + vec2(-0.01, 0.02)) / u_radius)) * u_shadow * 0.45 * step(1.0, r);
  if (r < 1.0){ float k = 1.0 / u_zoom * (1.0 + u_edge * pow(r, 4.0) * 1.5); vec2 q = p * k; float fr = u_fringe * 0.01 * pow(r, 3.0);
    vec2 n = normalize(p + 1e-5);
    vec3 g = vec3(texM(C + fromA(q + n*fr)).r, texM(C + fromA(q)).g, texM(C + fromA(q - n*fr)).b);
    g += vec3(1.0) * smoothstep(0.85, 1.0, r) * u_rim * 0.5 * (0.5 + 0.5*dot(n, normalize(vec2(-0.6, 0.8))));
    c = mix(c, g, smoothstep(1.0, 0.985, r)); }
  outColor = vec4(mix(src, clamp(c,0.,1.), u_blend), 1.0); }` });
