// ---------- PREMIUM ----------
def({ id: 'fluid-gradient', name: 'Fluid Gradient', cat: 'Premium', desc: 'Your image melted into a flowing mesh gradient.',
  c: [['blur', 'Blur', 0, 60, 0.5, 26], ['warp', 'Warp', 0, 1, 0.01, 0.45], ['scale', 'Warp scale', 0.5, 8, 0.05, 2.2], ['speed', 'Speed', 0, 3, 0.05, 1], ['detail', 'Detail', 0, 1, 0.01, 0.15], ['contrast', 'Contrast', 0, 1, 0.01, 0.35], ['shift', 'Shift', 0, 1, 0.01, 0], ['shadow', 'Shadows', '#186ae6'], ['lowMid', 'Low mids', '#9bbfe8'], ['mid', 'Mids', '#f6da7a'], ['highMid', 'High mids', '#d72f2a'], ['highlight', 'Highlights', '#186ae6'], ['blend', 'Blend', 0, 1, 0.01, 1]],
  motion: { def: 'flow', swell: [['warp', 0.25]], clock: true },
  passes: [
`void main(){ outColor = vec4(gaussAxis(u_texture, v_uv, vec2(1,0), u_blur*scaleK()), 1.0); }`,
`void main(){ outColor = vec4(gaussAxis(u_texture, v_uv, vec2(0,1), u_blur*scaleK()), 1.0); }`,
`void main(){ vec3 src = texIn(v_uv); float t = u_clock * u_speed * 0.3; vec2 p = v_uv * aspectVec() * u_scale;
  vec2 q = vec2(fbm(p + t), fbm(p + 5.2 - t*0.7)); vec2 r = vec2(fbm(p + 3.0*q + 1.7 + t*0.4), fbm(p + 3.0*q + 9.2));
  vec2 uv = v_uv + (r - 0.5) * u_warp * 0.35;
  float l = luma(tex(uv)); l = mix(l, luma(texIn(uv)), u_detail);
  l = clamp((l - 0.5) * (1.0 + u_contrast * 2.0) + 0.5, 0.0, 1.0);
  l = fract(l + u_shift);
  vec3 c = ramp5(l, u_shadow, u_lowMid, u_mid, u_highMid, u_highlight);
  c += (hash(gl_FragCoord.xy) - 0.5) * 0.02;
  outColor = vec4(mix(src, c, u_blend), 1.0); }`] });

def({ id: 'disintegrate', name: 'Disintegrate', cat: 'Premium', desc: 'The image dissolves into drifting embers.',
  c: [['progress', 'Dissolve', 0, 1, 0.01, 0.45], ['angle', 'Direction', 0, 360, 1, 0], ['size', 'Grain', 2, 12, 1, 3], ['spread', 'Drift', 0, 1, 0.01, 0.6], ['turbulence', 'Turbulence', 0, 1, 0.01, 0.5], ['ember', 'Ember edge', 0, 1, 0.01, 0.7], ['emberColor', 'Ember colour', '#ff5a14'], ['background', 'Background', '#0a090c'], ['seed', 'Seed', 0, 100, 1, 11]],
  motion: { def: 'breathe', swell: [['progress', 0.25]], flow: [['angle', 0.1], ['progress', 0.12]] },
  fs: `float field(vec2 uv, vec2 dir){ return dot(uv - 0.5, dir) * 0.8 + 0.5 + (fbm(uv * 4.0 + u_seed) - 0.5) * 0.5; }
void main(){ vec2 dir = vec2(cos(radians(u_angle)), sin(radians(u_angle)));
  float g = u_size * scaleK(); float prog = u_progress * 1.4 - 0.2;
  vec3 col = u_background;
  float f0 = field(v_uv, dir);
  // solid part still intact
  if (f0 > prog){ col = tex(v_uv); float edge = smoothstep(0.06, 0.0, f0 - prog); col = mix(col, u_emberColor * 1.4, edge * u_ember); }
  // particles: look back along the drift for grains that left from there
  for (int i = 1; i <= 20; i++){
    float d = float(i) * 0.015 * (0.4 + u_spread);
    vec2 back = v_uv - dir * d / aspectVec();
    vec2 cell = floor(back * u_resolution / g); vec2 cuv = (cell + 0.5) * g / u_resolution;
    float h = hash(cell + u_seed);
    float fc = field(cuv, dir);
    float released = prog - fc; if (released <= 0.0) continue;
    float travel = released * (0.6 + h) * u_spread * 0.5;
    vec2 tur = (vec2(vnoise(cell*0.1 + released*3.0), vnoise(cell*0.1 + 7.0 + released*3.0)) - 0.5) * u_turbulence * 0.05;
    vec2 pos = cuv + dir / aspectVec() * travel + tur;
    vec2 dpx = (v_uv - pos) * u_resolution;
    if (h < 0.55 && length(dpx) < g * 0.45){ float fade = 1.0 - smoothstep(0.2, 0.9, released); vec3 pc = mix(tex(cuv), u_emberColor * 1.3, smoothstep(0.0, 0.3, released) * u_ember); col = mix(col, pc, fade); }
  }
  outColor = vec4(clamp(col,0.,1.), 1.0); }` });

def({ id: 'tunnel', name: 'Tunnel', cat: 'Premium', desc: 'Fly down a tunnel tiled with your image.',
  c: [['centerX', 'Center X', 0, 1, 0.01, 0.5], ['centerY', 'Center Y', 0, 1, 0.01, 0.5], ['shape', 'Shape', ['Square', 'Round'], 0], ['tiles', 'Tiles', 0.5, 8, 0.01, 2], ['travel', 'Travel', 0, 1, 0.01, 0], ['twist', 'Twist', -1, 1, 0.01, 0], ['fog', 'Fog', 0, 1, 0.01, 0.5], ['fogColor', 'Fog colour', '#05060a'], ['gap', 'Tile gap', 0, 0.2, 0.005, 0.04]], handles: [['centerX', 'centerY', 'Vanishing point']],
  motion: { def: 'flow', swell: [['twist', 0.2]], flow: [['travel', 0.5, 16]] },
  fs: `void main(){ vec2 C = vec2(u_centerX, 1.0 - u_centerY); vec2 p = (v_uv - C) * aspectVec();
  float r = u_shape < 0.5 ? max(abs(p.x), abs(p.y)) : length(p); float a = atan(p.y, p.x);
  float z = 0.25 / max(r, 1e-4);
  vec2 uv = vec2(a / TAU * 4.0 * u_tiles * 0.5 + z * u_twist, z * u_tiles * 0.5 + u_travel * u_tiles * 2.0);
  if (u_shape < 0.5){ vec2 q = p / r; float side = abs(q.x) > abs(q.y) ? (q.x > 0.0 ? 0.0 : 2.0) : (q.y > 0.0 ? 1.0 : 3.0); float along = abs(q.x) > abs(q.y) ? q.y * sign(q.x) : -q.x * sign(q.y); uv.x = (side + along * 0.5 + 0.5) * u_tiles * 0.5 + z * u_twist; }
  vec2 f = fract(uv);
  vec3 c = tex(f);
  float gp = step(f.x, u_gap) + step(f.y, u_gap); c = mix(c, u_fogColor, min(gp, 1.0));
  c = mix(c, u_fogColor, (1.0 - exp(-z * 0.25)) * u_fog * 1.2);
  outColor = vec4(clamp(c,0.,1.), 1.0); }` });

def({ id: 'portal', name: 'Portal', cat: 'Premium', desc: 'A glowing blob portal into another image.',
  c: [['image', 'Inside image', 'image'], ['centerX', 'Center X', 0, 1, 0.01, 0.65], ['centerY', 'Center Y', 0, 1, 0.01, 0.55], ['size', 'Size', 0.05, 0.6, 0.01, 0.35], ['blobs', 'Blobs', 1, 8, 1, 7], ['spread', 'Spread', 0, 1, 0.01, 0.6], ['glow', 'Glow colour', '#9aeffd'], ['rim', 'Rim glow', 0, 1.5, 0.01, 1.08], ['warp', 'Lens warp', 0, 1, 0.01, 0.81], ['shadow', 'Shadow', 0, 1, 0.01, 0.59], ['seed', 'Seed', 0, 100, 1, 34]], handles: [['centerX', 'centerY', 'Portal']],
  motion: { def: 'breathe', swell: [['size', 0.08]], flow: [['spread', 0.15], ['size', 0.05]] },
  fs: `float portalSD(vec2 p, float t){ float d = 1e3; float R = u_size * 0.5;
  for (int i = 0; i < 8; i++){ if (float(i) >= u_blobs) break; vec2 h = hash2(vec2(float(i), u_seed)) - 0.5; vec2 o = h * R * 1.6 * u_spread + vec2(sin(t + float(i)), cos(t*0.8 + float(i)*1.7)) * R * 0.05;
    float rr = R * (0.45 + 0.35 * hash(vec2(u_seed, float(i)))); float di = length(p - o) - rr;
    float k = R * 0.4; float hh = clamp(0.5 + 0.5*(d - di)/k, 0.0, 1.0); d = mix(d, di, hh) - k*hh*(1.0-hh); }
  return d; }
void main(){ vec2 C = vec2(u_centerX, 1.0 - u_centerY); vec2 p = (v_uv - C) * aspectVec(); float t = u_clock * 0.6;
  float d = portalSD(p, t);
  vec3 c = tex(v_uv);
  c *= 1.0 - (1.0 - smoothstep(0.0, u_size*0.25, portalSD(p + vec2(-0.01, 0.02), t))) * u_shadow * 0.5 * step(0.0, d);
  if (d < 0.0){ float depth = clamp(-d / (u_size*0.3), 0.0, 1.0); vec2 q = p * (1.0 - u_warp * 0.35 * (1.0 - depth)) / 1.15;
    vec2 iuv = C + q / aspectVec();
    vec3 inside = u_imageLoaded > 0.5 ? texture(u_image, clamp(iuv, 0.0, 1.0)).rgb : hueShift(tex(clamp(0.5 + (iuv - 0.5) * 0.6, 0.0, 1.0)), 0.45) * vec3(0.8, 0.95, 1.2);
    c = inside; }
  c += u_glow * exp(-abs(d) * 90.0) * u_rim;
  c += u_glow * exp(-max(d, 0.0) * 25.0) * u_rim * 0.15;
  outColor = vec4(clamp(c,0.,1.), 1.0); }` });

def({ id: 'pointillist', name: 'Pointillist', cat: 'Premium', desc: 'Seurat-style coloured dots.',
  c: [['size', 'Dot spacing', 5, 50, 0.5, 15], ['density', 'Density', 0, 1.5, 0.01, 0.9], ['variance', 'Size variance', 0, 1, 0.01, 0.45], ['mode', 'Mode', ['Light on dark', 'Ink on paper'], 0], ['ink1', 'Shadow ink', '#4a1f8c'], ['ink2', 'Mid ink', '#e8743c'], ['ink3', 'Light ink', '#ffdcb0'], ['sourceColor', 'Source colour', 0, 1, 0.01, 0.15], ['sheen', 'Sheen', 0, 1, 0.01, 0.35], ['background', 'Ground', '#150a26'], ['blend', 'Blend', 0, 1, 0.01, 1]],
  fs: `void main(){ vec3 src = tex(v_uv); float s = u_size * scaleK(); vec2 P = gl_FragCoord.xy / s; vec2 id = floor(P);
  bool paper = u_mode > 0.5; vec3 col = paper ? vec3(0.96, 0.94, 0.9) : u_background;
  for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++){
    vec2 cid = id + vec2(i, j);
    for (int k = 0; k < 2; k++){
      vec2 o = hash2(cid + float(k) * 13.1); vec2 cen = cid + o;
      vec3 c = texPx(cen * s); float l = luma(c);
      float t = paper ? 1.0 - l : l;
      float r = (0.25 + 0.35 * t * u_density) * (1.0 - u_variance * hash(cen + 3.0));
      float d = length(P - cen) - r;
      if (d < 0.0){ vec3 ink = ramp3(l, u_ink1, u_ink2, u_ink3); ink = mix(ink, clamp(saturateC(c, 1.4)*1.2, 0.0, 1.0), u_sourceColor);
        vec2 nn = (P - cen) / r; ink *= 1.0 + u_sheen * 0.4 * (dot(nn, vec2(-0.6, 0.6)));
        col = ink; }
    }
  }
  outColor = vec4(mix(src, clamp(col,0.,1.), u_blend), 1.0); }` });

def({ id: 'isoblocks', name: 'Isoblocks', cat: 'Premium', desc: 'A city of isometric blocks from your image.',
  c: [['columns', 'Columns', 8, 120, 1, 44], ['height', 'Height', 0, 12, 0.1, 4], ['base', 'Base', 0.05, 2, 0.01, 0.4], ['heightFrom', 'Height from', ['Brightness', 'Darkness'], 0], ['steps', 'Terraces', 0, 12, 1, 0], ['gap', 'Edge lines', 0, 2, 0.01, 0.6], ['saturation', 'Saturation', 0, 2, 0.01, 1.15], ['background', 'Background', '#0c0e13'], ['blend', 'Blend', 0, 1, 0.01, 1]],
  fs: `void main(){ vec3 src = tex(v_uv); float s = u_resolution.x / u_columns; vec2 P = gl_FragCoord.xy;
  vec2 dir = normalize(vec2(-0.85, 1.0)); float extr = s * u_height;
  vec3 col = u_background; float best = -1.0;
  for (int i = 0; i < 96; i++){
    float t = float(i) * s * 0.2; if (t > extr + s*u_base*2.0) break;
    vec2 Q = P - dir * t; vec2 id = floor(Q / s); vec2 f = fract(Q / s);
    vec3 c = texPx((id + 0.5) * s); float l = luma(c); if (u_heightFrom > 0.5) l = 1.0 - l;
    if (u_steps > 0.5) l = floor(l * u_steps) / u_steps;
    float h = (l * u_height + u_base) * s;
    vec3 cc = clamp(saturateC(c, u_saturation), 0.0, 1.0);
    vec2 Qt = P - dir * h; vec2 idt = floor(Qt / s); vec2 ft = fract(Qt / s);
    float line = u_gap * 0.03;
    if (idt == id){ float e = step(min(min(ft.x, ft.y), min(1.0 - ft.x, 1.0 - ft.y)), line); col = mix(cc * 1.1, cc * 0.5, e); best = t; }
    else if (t <= h){ float e = step(min(f.x, 1.0 - f.y) * 0.0 + min(abs(t - h), 1e3) / s, line*2.0); col = (f.x < 1.0 - f.y ? cc * 0.55 : cc * 0.78) * (1.0 - e*0.4); best = t; }
  }
  outColor = vec4(mix(src, col, u_blend), 1.0); }` });

def({ id: 'windswept', name: 'Windswept', cat: 'Premium', desc: 'Expressive brush strokes swept by the wind.',
  c: [['length', 'Stroke length', 8, 160, 1, 64], ['width', 'Stroke width', 1, 16, 0.1, 6.5], ['scale', 'Flow scale', 40, 800, 1, 260], ['turbulence', 'Turbulence', 0, 2, 0.01, 0.9], ['follow', 'Follow edges', 0, 1, 0.01, 0.75], ['bristles', 'Bristles', 0, 1, 0.01, 0.6], ['underpaint', 'Underpaint', 0, 1, 0.01, 0.35], ['saturation', 'Saturation', 0, 2, 0.01, 1.15], ['background', 'Canvas', '#0b1119'], ['seed', 'Seed', 0, 99, 1, 7], ['blend', 'Blend', 0, 1, 0.01, 1]],
  passes: [
`void main(){ outColor = vec4(discBlur(u_texture, v_uv, 3.0*scaleK()), 1.0); }`,
`vec2 flowDir(vec2 uv){ vec2 g = sobel(u_texture, uv, 3.0*scaleK()); vec2 edge = normalize(vec2(-g.y, g.x) + 1e-4);
  vec2 p = uv * aspectVec() * 1000.0 / u_scale + u_seed; float a = (fbm(p) - 0.5) * TAU * u_turbulence + 0.6;
  vec2 wind = vec2(cos(a), sin(a)); return normalize(mix(wind, edge * sign(dot(edge, wind) + 1e-4), u_follow * smoothstep(0.02, 0.15, length(g)))); }
void main(){ vec3 src = texIn(v_uv); float k = scaleK(); vec2 P = gl_FragCoord.xy;
  // cell of strokes: each pixel takes the stroke from the nearest seed whose stroke passes through it
  float cs = u_width * k * 2.2; vec2 id = floor(P / cs);
  vec3 col = mix(u_background, tex(v_uv) * 0.8, u_underpaint); float bestW = 0.0;
  for (int j = -3; j <= 3; j++) for (int i = -3; i <= 3; i++){
    vec2 cid = id + vec2(i, j); vec2 seed = (cid + hash2(cid + u_seed)) * cs;
    vec2 suv = seed / u_resolution; vec2 d = flowDir(suv);
    vec2 rel = P - seed; float along = dot(rel, d), across = dot(rel, vec2(-d.y, d.x));
    float L = u_length * k * (0.5 + hash(cid + 3.0) * 0.5) * 0.5;
    if (abs(along) > L) continue;
    float w = u_width * k * (1.0 - pow(abs(along) / L, 3.0));
    if (abs(across) > w) continue;
    float br = 1.0 - u_bristles * 0.5 * step(0.5, fract(across / (w*0.25) + hash(cid)*3.0));
    float pri = hash(cid + 9.0);
    if (pri > bestW){ bestW = pri; vec3 c = clamp(saturateC(tex(suv), u_saturation), 0.0, 1.0); col = c * br * (0.9 + 0.2 * (along / L)); }
  }
  outColor = vec4(mix(src, clamp(col,0.,1.), u_blend), 1.0); }`] });

def({ id: 'terrain-lines', name: 'Terrain Lines', cat: 'Premium', desc: 'Your image as glowing 3D ridge lines.',
  c: [['spacing', 'Detail', 1, 6, 1, 3], ['depth', 'Relief', 0, 2, 0.01, 1.06], ['pitch', 'Tilt', -70, 0, 1, -35], ['yaw', 'Turn', -45, 45, 1, 0], ['zoom', 'Zoom', 0.5, 1.6, 0.01, 1.05], ['levels', 'Line count', 4, 160, 1, 70], ['lineWidth', 'Line width', 0.3, 3, 0.05, 1], ['glow', 'Glow', 0, 2, 0.01, 1], ['surface', 'Surface', 0, 1, 0.01, 0.5], ['smooth', 'Smoothing', 0, 12, 0.5, 4], ['depthMode', 'Height from', ['Brightness', 'Darkness'], 0], ['low', 'Low colour', '#b3122a'], ['high', 'High colour', '#ffd166'], ['background', 'Background', '#0b0303']],
  splat: {
    mode: 'tris',
    count: (c) => { const cols = Math.round(60 + 60 * c.spacing); return Math.round(c.levels) * cols * 12; },
    bg: c => c.background,
    vs: `out vec3 v_col; out float v_kind; out float v_y;
vec3 proj(vec2 uv, float hgt){ vec2 a = aspectVec(); float X = (uv.x - 0.5) * a.x, Z = uv.y - 0.5, Y = hgt * u_depth * 0.22;
  float cy = cos(radians(u_yaw)), sy = sin(radians(u_yaw)); float X2 = cy*X - sy*Z; Z = sy*X + cy*Z; X = X2;
  float t = radians(-u_pitch); float yp = Z*cos(t) + Y*sin(t); float zp = Z*sin(t) - Y*cos(t);
  float persp = 2.2 / (2.2 + zp); return vec3(X * persp * u_zoom / a.x * 1.8, yp * persp * u_zoom * 1.8, zp); }
float H(vec2 uv){ vec2 o = vec2(u_smooth) / u_resolution * 2.0; float l = (luma(texture(u_texture, uv).rgb) * 2.0 + luma(texture(u_texture, uv + o).rgb) + luma(texture(u_texture, uv - o).rgb) + luma(texture(u_texture, uv + vec2(o.x, -o.y)).rgb) + luma(texture(u_texture, uv + vec2(-o.x, o.y)).rgb)) / 6.0; return u_depthMode > 0.5 ? 1.0 - l : l; }
void main(){ float cols = floor(60.0 + 60.0 * u_spacing + 0.5); float id = float(gl_VertexID); float seg = floor(id / 12.0); float v = mod(id, 12.0);
  float row = floor(seg / cols); float col = mod(seg, cols);
  float rows = floor(u_levels + 0.5);
  float rv = 1.0 - (row + 0.5) / rows;   // draw far rows first (top of image)
  float x0 = col / cols, x1 = (col + 1.0) / cols;
  float h0 = H(vec2(x0, rv)), h1 = H(vec2(x1, rv));
  vec3 a = proj(vec2(x0, rv), h0), b = proj(vec2(x1, rv), h1);
  vec3 a0 = proj(vec2(x0, rv), -0.6), b0 = proj(vec2(x1, rv), -0.6);
  float lw = u_lineWidth * 2.0 / u_resolution.y * max(1.0, u_resolution.y/700.0);
  vec2 pos; float kind;
  if (v < 6.0){ // occluding fill under the line
    kind = 0.0; int k = int(v); pos = k==0 ? a.xy : k==1 ? b.xy : k==2 ? b0.xy : k==3 ? a.xy : k==4 ? b0.xy : a0.xy;
  } else { kind = 1.0; int k = int(v) - 6; vec2 n = vec2(0.0, lw); pos = k==0 ? a.xy + n : k==1 ? b.xy + n : k==2 ? b.xy - n : k==3 ? a.xy + n : k==4 ? b.xy - n : a.xy - n; }
  gl_Position = vec4(pos, 0.0, 1.0);
  float hh = (h0 + h1) * 0.5; v_col = mix(u_low, u_high, hh); v_kind = kind; v_y = hh; }`,
    fs: `in vec3 v_col; in float v_kind; in float v_y;
void main(){ if (v_kind < 0.5){ vec3 c = u_background + v_col * u_surface * 0.12 * v_y; outColor = vec4(c, 1.0); return; }
  vec3 c = v_col * (0.8 + u_glow * 0.5 * v_y); outColor = vec4(c, 1.0); }` } });

def({ id: 'bas-relief', name: 'Bas Relief', cat: 'Premium', desc: 'Sculpted relief carved from your image.',
  c: [['depth', 'Relief', 0, 2, 0.01, 0.8], ['pitch', 'Tilt', -70, 0, 1, -32], ['yaw', 'Turn', -45, 45, 1, 12], ['smooth', 'Smoothing', 0, 14, 0.5, 5], ['colour', 'Image colour', 0, 1, 0.01, 0.72], ['rim', 'Rim light', 0, 1.5, 0.01, 0.7], ['gloss', 'Gloss', 0, 1, 0.01, 0.4], ['depthMode', 'Height from', ['Brightness', 'Darkness'], 0], ['background', 'Background', '#06070a']],
  fs: `float Hh(vec2 uv){ float l = luma(discBlur(u_texture, uv, (1.0 + u_smooth) * scaleK())); return u_depthMode > 0.5 ? 1.0 - l : l; }
void main(){ vec2 uv = v_uv; float tilt = radians(-u_pitch); vec2 yaw = vec2(sin(radians(u_yaw)), 0.0);
  // parallax: march toward the viewer to find the visible height
  vec2 view = vec2(yaw.x, -sin(tilt)) * 0.06 * u_depth;
  vec2 p = uv; float h = 0.0;
  for (int i = 0; i < 16; i++){ h = Hh(p); p = uv + view * (h - 0.5); }
  float e = 1.5 / u_resolution.x;
  float hx = Hh(p + vec2(e, 0)) - Hh(p - vec2(e, 0)), hy = Hh(p + vec2(0, e)) - Hh(p - vec2(0, e));
  vec3 n = normalize(vec3(-hx, -hy, 2.0 * e / max(u_depth, 0.05) * 80.0));
  vec3 L = normalize(vec3(-0.5, 0.6, 0.6));
  float diff = clamp(dot(n, L), 0.0, 1.0);
  float spec = pow(max(0.0, dot(reflect(-L, n), vec3(0, 0, 1))), 24.0) * u_gloss;
  float rim = pow(1.0 - n.z, 2.0) * u_rim;
  vec3 base = mix(vec3(0.82, 0.8, 0.76), tex(p), u_colour);
  vec3 c = base * (0.25 + 0.85 * diff) + spec + rim * vec3(0.9, 0.95, 1.0) * 0.6;
  if (p.x < 0.0 || p.y < 0.0 || p.x > 1.0 || p.y > 1.0) c = u_background;
  outColor = vec4(clamp(c,0.,1.), 1.0); }` });

def({ id: 'dome-tiles', name: 'Dome Tiles', cat: 'Premium', desc: 'Stand inside a dome tiled with your image.',
  c: [['tiles', 'Tiles around', 6, 30, 1, 12], ['fov', 'Field of view', 50, 150, 1, 105], ['yaw', 'Look left/right', -180, 180, 1, 0], ['pitch', 'Look up/down', -60, 60, 1, 8], ['centerX', 'Center X', 0, 1, 0.01, 0.5], ['centerY', 'Center Y', 0, 1, 0.01, 0.5], ['gap', 'Gap', 0, 0.35, 0.01, 0.08], ['tileZoom', 'Tile zoom', 0.15, 1, 0.01, 0.5], ['variety', 'Variety', 0, 1, 0.01, 0.8], ['shade', 'Depth shading', 0, 1, 0.01, 0.6], ['background', 'Background', '#05070c'], ['seed', 'Seed', 0, 99, 1, 3], ['blend', 'Blend', 0, 1, 0.01, 1]],
  motion: { def: 'flow', flow: [['yaw', 0.5, 20]] },
  fs: `void main(){ vec3 src = tex(v_uv); vec2 p = (v_uv - vec2(u_centerX, 1.0 - u_centerY)) * aspectVec();
  float f = 1.0 / tan(radians(u_fov) * 0.5);
  vec3 rd = normalize(vec3(p, f * 0.5));
  float cp = cos(radians(u_pitch)), sp = sin(radians(u_pitch)); rd = vec3(rd.x, rd.y*cp + rd.z*sp, -rd.y*sp + rd.z*cp);
  float cy = cos(radians(u_yaw)), sy = sin(radians(u_yaw)); rd = vec3(rd.x*cy + rd.z*sy, rd.y, -rd.x*sy + rd.z*cy);
  float lon = atan(rd.x, rd.z); float lat = asin(clamp(rd.y, -1.0, 1.0));
  float n = u_tiles; vec2 g = vec2(lon / TAU * n, lat / PI * n * 0.5 + 0.5);
  vec2 id = floor(g); vec2 t = fract(g);
  vec3 col = u_background;
  if (t.x > u_gap*0.5 && t.x < 1.0 - u_gap*0.5 && t.y > u_gap*0.5 && t.y < 1.0 - u_gap*0.5){
    vec2 tt = (t - u_gap*0.5) / (1.0 - u_gap);
    vec2 o = hash2(id + u_seed) * (1.0 - u_tileZoom) * u_variety + (1.0 - u_tileZoom) * 0.5 * (1.0 - u_variety);
    col = tex(o + tt * u_tileZoom);
    col *= 1.0 - u_shade * 0.5 * (1.0 - abs(rd.z)) - u_shade * 0.3 * abs(lat) / 1.57;
  }
  outColor = vec4(mix(src, col, u_blend), 1.0); }` });

const XRAY_PAL = ['Ember', 'Ice', 'Gold', 'Holo', 'Original'];
def({ id: 'xray-scan', name: 'X-Ray Scan', cat: 'Premium', desc: 'Surveillance-style X-ray scan windows with HUD.',
  c: [['windows', 'Scan windows', ['None', 'One', 'Two', 'Three'], 2], ['palette1', 'Window 1 colour', XRAY_PAL, 0], ['x1', 'Window 1 X', 0, 1, 0.01, 0.34], ['y1', 'Window 1 Y', 0, 1, 0.01, 0.32], ['size1', 'Window 1 size', 0.08, 0.8, 0.01, 0.3], ['palette2', 'Window 2 colour', XRAY_PAL, 1], ['x2', 'Window 2 X', 0, 1, 0.01, 0.66], ['y2', 'Window 2 Y', 0, 1, 0.01, 0.64], ['size2', 'Window 2 size', 0.08, 0.8, 0.01, 0.32], ['palette3', 'Window 3 colour', XRAY_PAL, 2], ['x3', 'Window 3 X', 0, 1, 0.01, 0.74], ['y3', 'Window 3 Y', 0, 1, 0.01, 0.24], ['size3', 'Window 3 size', 0.08, 0.8, 0.01, 0.22],
    ['swirl', 'Lens swirl', 0, 1, 0.01, 0.3], ['streak', 'Zoom streak', 0, 1, 0.01, 0.35], ['fringe', 'Iridescence', 0, 1, 0.01, 0.5], ['invert', 'Invert X-ray', true], ['glow', 'Glow', 0, 1, 0.01, 0.6], ['contrast', 'Contrast', 0, 1, 0.01, 0.35], ['tint', 'X-ray tint', '#eef3fa'], ['frame', 'Frame style', ['Crosshair', 'Viewfinder'], 0], ['hudColor', 'HUD colour', '#ffffff'], ['hudOpacity', 'HUD opacity', 0, 1, 0.01, 1], ['textSize', 'Text size', 0.5, 2.5, 0.05, 1],
    ['label1', 'Window 1 label', 'text', 'Specimen 01'], ['label2', 'Window 2 label', 'text', 'Specimen 02'], ['label3', 'Window 3 label', 'text', 'Specimen 03'], ['topLeft', 'Top left', 'text', 'SURVEILLANCE AESTHETICS'], ['topRight', 'Top right', 'text', 'BIOMETRIC OVERLAY'], ['caption', 'Caption', 'text', 'A natural phenomenon'], ['stamp', 'Timestamp', 'text', '05/03/2026 13:36'], ['bottomLeft', 'Bottom left', 'text', 'FIELD STUDY'], ['bottomRight', 'Bottom right', 'text', 'STIPPLE LAB'], ['blend', 'Blend', 0, 1, 0.01, 1]],
  handles: [['x1', 'y1', 'Window 1'], ['x2', 'y2', 'Window 2'], ['x3', 'y3', 'Window 3']],
  hud: (x, c, w, h) => {
    const k = Math.max(w, h) / 1000 * c.textSize, pad = 28 * Math.max(w, h) / 1000;
    x.globalAlpha = c.hudOpacity; x.fillStyle = c.hudColor; x.strokeStyle = c.hudColor; x.lineWidth = 1.5 * k;
    x.font = `${Math.round(14 * k)}px "Space Mono", ui-monospace, monospace`; x.textBaseline = 'top';
    x.fillText(c.topLeft || '', pad, pad); x.textAlign = 'right'; x.fillText(c.topRight || '', w - pad, pad);
    x.textBaseline = 'bottom'; x.fillText(c.bottomRight || '', w - pad, h - pad); x.textAlign = 'left'; x.fillText(c.bottomLeft || '', pad, h - pad);
    x.font = `${Math.round(22 * k)}px "Fraunces", Georgia, serif`; x.fillText(c.caption || '', pad, h - pad - 26 * k);
    x.font = `${Math.round(12 * k)}px "Space Mono", ui-monospace, monospace`; x.textAlign = 'right'; x.fillText(c.stamp || '', w - pad, h - pad - 22 * k); x.textAlign = 'left';
    const n = Math.round(c.windows), S = Math.min(w, h);
    for (let i = 1; i <= n; i++) {
      const cx = c['x' + i] * w, cy = c['y' + i] * h, r = c['size' + i] * S * 0.5;
      if (Math.round(c.frame) === 0) { x.beginPath(); x.moveTo(cx - r * 1.25, cy); x.lineTo(cx - r * 0.85, cy); x.moveTo(cx + r * 0.85, cy); x.lineTo(cx + r * 1.25, cy); x.moveTo(cx, cy - r * 1.25); x.lineTo(cx, cy - r * 0.85); x.moveTo(cx, cy + r * 0.85); x.lineTo(cx, cy + r * 1.25); x.stroke(); x.beginPath(); x.arc(cx, cy, r * 1.02, 0, Math.PI * 2); x.stroke(); }
      else { const L = r * 0.3; [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([sx, sy]) => { x.beginPath(); x.moveTo(cx + sx * r, cy + sy * (r - L)); x.lineTo(cx + sx * r, cy + sy * r); x.lineTo(cx + sx * (r - L), cy + sy * r); x.stroke(); }); }
      x.font = `${Math.round(12 * k)}px "Space Mono", ui-monospace, monospace`; x.textBaseline = 'top';
      x.fillText((c['label' + i] || '').toUpperCase(), cx + r * 0.75, cy + r * 0.8);
    }
    x.globalAlpha = 1;
  },
  fs: `vec3 xpal(int p, float t, vec3 src){
  if (p == 0) return ramp5(t, vec3(0.04,0.0,0.0), vec3(0.5,0.04,0.0), vec3(1.0,0.34,0.06), vec3(1.0,0.72,0.45), vec3(1.0,0.98,0.94));
  if (p == 1) return ramp5(t, vec3(0.0,0.02,0.09), vec3(0.04,0.2,0.62), vec3(0.26,0.62,1.0), vec3(0.76,0.92,1.0), vec3(1.0));
  if (p == 2) return ramp5(t, vec3(0.05,0.02,0.0), vec3(0.38,0.18,0.02), vec3(0.82,0.56,0.14), vec3(1.0,0.86,0.5), vec3(1.0,1.0,0.94));
  if (p == 3) return ramp5(t, vec3(0.0,0.04,0.1), vec3(0.0,0.42,0.58), vec3(0.25,0.9,0.86), vec3(0.86,1.0,0.95), vec3(1.0));
  return src; }
void main(){ vec3 src = tex(v_uv); vec2 a = aspectVec();
  float l = luma(src); float xr = u_invert > 0.5 ? 1.0 - l : l; xr = clamp((xr - 0.5) * (1.0 + u_contrast * 2.0) + 0.5, 0.0, 1.0);
  vec3 c = mix(vec3(0.02), u_tint, pow(xr, 1.4));
  c += max(discBlur(u_texture, v_uv, 6.0*scaleK()) - 0.0, 0.0) * 0.0;
  int n = int(u_windows + 0.5); float S = min(u_resolution.x, u_resolution.y) / u_resolution.y;
  for (int i = 1; i <= 3; i++){ if (i > n) break;
    vec2 cc = i == 1 ? vec2(u_x1, 1.0 - u_y1) : i == 2 ? vec2(u_x2, 1.0 - u_y2) : vec2(u_x3, 1.0 - u_y3);
    float sz = (i == 1 ? u_size1 : i == 2 ? u_size2 : u_size3) * 0.5 * S;
    int p = int((i == 1 ? u_palette1 : i == 2 ? u_palette2 : u_palette3) + 0.5);
    vec2 d = (v_uv - cc) * a; float r = length(d) / sz;
    if (r < 1.0){ float sw = u_swirl * (1.0 - r) * 2.0; vec2 q = rot(sw) * d * (1.0 - u_streak * 0.25 * (1.0 - r));
      vec2 uv = cc + q / a; vec3 s = tex(uv); float t = u_invert > 0.5 ? 1.0 - luma(s) : luma(s);
      vec3 w = xpal(p, clamp((t - 0.5)*(1.0 + u_contrast) + 0.5, 0.0, 1.0), s);
      w += rainbow(r * 2.0 + t) * u_fringe * 0.15 * smoothstep(0.6, 1.0, r);
      c = mix(c, w, smoothstep(1.0, 0.98, r)); }
    c += (p == 4 ? vec3(1.0) : xpal(p, 0.75, src)) * exp(-abs(r - 1.0) * 30.0) * u_glow * 0.5;
  }
  vec4 hud = texture(u_hud, v_uv); c = c * (1.0 - hud.a) + hud.rgb;
  outColor = vec4(mix(src, clamp(c,0.,1.), u_blend), 1.0); }` });
