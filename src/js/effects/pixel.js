// ---------- PIXEL ----------
const MOSAIC_SHAPES = ['Mosaic', 'Circle', 'Diamond', 'Lego', 'Hex', 'Cross Stitch', 'Cross', 'Minus', 'Beads', 'Dither', 'Voxel', 'Dice', 'Ceramic Tile', 'LED', 'Tracker', 'Lattice', 'Square', 'Triangle'];
def({ id: 'pixelate', name: 'Mosaic', cat: 'Pixel', desc: 'Pixel mosaic with 18 cell shapes.',
  c: [['size', 'Cell Size', 2, 80, 1, 18], ['shape', 'Shape', MOSAIC_SHAPES, 0], ['grid', 'Grid', ['Square', 'Hex'], 0, { shape: [0, 1, 2, 16] }],
    ['angle', 'Angle', 0, 360, 1, 0], ['gap', 'Gap', 0, 0.7, 0.01, 0], ['color', 'Color', 0, 1, 0.01, 1], ['levels', 'Colour Steps', 2, 16, 1, 16], ['contrast', 'Contrast', 0, 1, 0.01, 0.3],
    ['toneScale', 'Size by Tone', 0, 1, 0.01, 0], ['softness', 'Softness', 0, 1, 0.01, 0], ['jitter', 'Jitter', 0, 1, 0.01, 0], ['ring', 'Ring', 0, 0.9, 0.01, 0, { shape: [1, 2, 4, 16] }],
    ['lineStyle', 'Line Style', ['Full', 'Short'], 0, { shape: [7] }], ['lineWidth', 'Line Height', 0.05, 1, 0.01, 0.34, { shape: [7, 15] }],
    ['glyph', 'Glyph', ['Triangle', 'Up Arrow', 'Down Arrow', 'Mixed Arrows'], 0, { shape: [17] }], ['triLayout', 'Pattern', ['Tessellate', 'Rows'], 0, { shape: [17] }],
    ['ditherMode', 'Dither Pattern', ['Bayer 4x4', 'Bayer 8x8', 'Noise'], 0, { shape: [9] }], ['pipSize', 'Pip Size', 0.4, 1.2, 0.01, 1, { shape: [11] }], ['faceOrder', 'Pips Follow', ['Shadows', 'Highlights'], 0, { shape: [11] }],
    ['hole', 'Hole Size', 0, 0.8, 0.01, 0.4, { shape: [8] }], ['layout', 'Layout', ['Triad', 'Stripes', 'Dot'], 0, { shape: [13] }], ['glow', 'Glow', 0, 1, 0.01, 0.5, { shape: [13, 14] }],
    ['variation', 'Glaze Variation', 0, 1, 0.01, 0.5, { shape: [12] }], ['depth', 'Depth', 0, 1, 0.01, 0.5], ['gloss', 'Gloss', 0, 1, 0.01, 0.5, { shape: [3, 8, 10, 11, 12] }],
    ['grout', 'Grout', '#b3ada1', { shape: [12] }], ['bgColor', 'Background', '#090909'], ['blend', 'Blend', 0, 1, 0.01, 1]],
  motion: { def: 'breathe', swell: [['gap', 0.3]] },
  fs: `
float pipsAt(vec2 f, int n, float r){
  vec2 p[6]; int cnt = 0; float d = 1e3;
  if (n==1){ d = length(f) - r; }
  else if (n==2){ d = min(length(f-vec2(-.22,.22)), length(f-vec2(.22,-.22))) - r; }
  else if (n==3){ d = min(min(length(f-vec2(-.24,.24)), length(f)), length(f-vec2(.24,-.24))) - r; }
  else if (n==4){ vec2 q = abs(f) - .22; d = length(q) - r; }
  else if (n==5){ vec2 q = abs(f) - .24; d = min(length(q), length(f)) - r; }
  else { vec2 q = abs(f) - vec2(.22,.0); q.y = abs(q.y) < .12 ? 0.0 : abs(f.y) - .24; d = length(vec2(abs(f.x)-.22, min(abs(f.y), abs(abs(f.y)-.24)))) - r; }
  return d;
}
void main(){
  vec2 P = rot(radians(u_angle)) * (gl_FragCoord.xy - u_resolution*0.5);
  float s = u_size * scaleK() * 0.6 + 1.0;
  int sh = int(u_shape + 0.5);
  bool hex = (u_grid > 0.5 && (sh==0||sh==1||sh==2||sh==16)) || sh == 4 || sh == 13 && u_layout > 1.5;
  vec2 id, f;
  if (hex){
    vec2 r = vec2(1.0, 1.7320508), h = r*0.5;
    vec2 a = mod(P/s, r) - h, b = mod(P/s - h, r) - h;
    f = dot(a,a) < dot(b,b) ? a : b; id = P/s - f; f *= 0.98;
  } else if (sh == 17 && u_triLayout < 0.5){
    vec2 q = P/s; id = floor(q); f = fract(q) - 0.5;
    if (mod(id.x + id.y, 2.0) > 0.5) f.y = -f.y;
  } else { vec2 q = P/s; if (sh==3||sh==8) q.x += 0.0; id = floor(q); f = fract(q) - 0.5; }
  vec2 jit = (hash2(id) - 0.5) * u_jitter * 0.5;
  vec2 cpx = rot(-radians(u_angle)) * ((id + (hex ? vec2(0) : vec2(0.5)) + jit) * s) + u_resolution*0.5;
  vec3 c = texPx(cpx);
  vec3 src = tex(v_uv);
  c = contrastC(c, 1.0 + u_contrast);
  c = floor(c * (u_levels - 1.0) + 0.5) / (u_levels - 1.0);
  float l = luma(c);
  vec3 col = mix(vec3(l), c, u_color);
  float g = 0.5 - u_gap*0.5;
  float tone = mix(1.0, sqrt(l), u_toneScale);
  float aa = (1.0 + u_softness*6.0) / s;
  float d = 0.0; vec3 o = col; float m = 1.0;
  if (sh == 0 || sh == 16){ d = sdRoundBox(f, vec2(g*tone), u_softness*0.25*g); if (sh==16) d = sdBox(f, vec2(g*tone*0.85)); }
  else if (sh == 1){ d = length(f) - g*tone; if (u_ring > 0.0) d = max(d, -(length(f) - g*tone*u_ring)); o = col * (1.0 - u_depth*0.35*smoothstep(0.0, g, length(f + 0.15))); }
  else if (sh == 2){ d = (abs(f.x) + abs(f.y)) - g*tone*1.3; if (u_ring > 0.0) d = max(d, -((abs(f.x)+abs(f.y)) - g*tone*1.3*u_ring)); }
  else if (sh == 3){ d = sdRoundBox(f, vec2(g*0.98), 0.06); float stud = length(f) - 0.28*tone; float sh2 = smoothstep(0.02, -0.04, stud); vec2 lf = f + vec2(0.06,-0.06); o = col * (0.8 + 0.25*smoothstep(0.3,-0.1,length(lf))); o = mix(o, col*1.15 + u_gloss*0.12, sh2*(0.6+0.4*smoothstep(0.0,-0.25,f.y-f.x))); o *= 1.0 - smoothstep(0.38, 0.5, max(abs(f.x),abs(f.y)))*0.35*u_depth; }
  else if (sh == 4){ d = sdHex(f.yx, g*tone*0.98); if (u_ring > 0.0) d = max(d, -sdHex(f.yx, g*tone*u_ring)); }
  else if (sh == 5){ float a1 = abs(f.x - f.y), a2 = abs(f.x + f.y); d = min(a1, a2)*0.707 - 0.09*tone; d = max(d, max(abs(f.x),abs(f.y)) - g); o = col * (0.75 + 0.35*fract((f.x+f.y)*6.0)); }
  else if (sh == 6){ d = min(sdBox(f, vec2(g*tone, 0.12*tone)), sdBox(f, vec2(0.12*tone, g*tone))); }
  else if (sh == 7){ float w = u_lineWidth*0.5*tone; float len = u_lineStyle > 0.5 ? g*0.6 : g; d = sdBox(f, vec2(len, w*0.5)); }
  else if (sh == 8){ d = length(f) - g*0.95; float hole = length(f) - u_hole*0.35; d = max(d, -hole); vec2 lf = f + vec2(0.12,-0.12); o = col*(0.65 + 0.5*smoothstep(0.45, 0.0, length(lf))); o += u_gloss*0.35*smoothstep(0.12, 0.0, length(f - vec2(-0.16, 0.18))); }
  else if (sh == 9){ vec2 cell = floor(gl_FragCoord.xy / max(1.0, s*0.25)); float th = u_ditherMode < 0.5 ? bayer4(cell) : u_ditherMode < 1.5 ? bayer8(cell) : hash(cell); m = step(th, l); o = mix(u_bgColor, col, m); d = -1.0; }
  else if (sh == 10){ d = sdBox(f, vec2(g)); vec2 q = f; float top = step(0.0, q.y - q.x*0.0) ; o = col * (q.y > abs(q.x) ? 1.15 : q.x > abs(q.y) ? 0.85 : q.x < -abs(q.y) ? 0.7 : 0.55); o = mix(col, o, u_depth*1.4); }
  else if (sh == 11){ d = sdRoundBox(f, vec2(g*0.95), 0.1); float face = u_faceOrder < 0.5 ? 1.0 - l : l; int n = int(clamp(floor(face*6.0)+1.0, 1.0, 6.0)); float pd = pipsAt(f, n, 0.07*u_pipSize); vec3 body = vec3(0.95, 0.93, 0.9); body = mix(body, col, 0.25*u_color); o = mix(body, vec3(0.08), smoothstep(0.01, -0.01, pd)); o *= 0.85 + 0.15*smoothstep(0.5, 0.0, length(f + vec2(0.15,-0.15))); }
  else if (sh == 12){ d = sdRoundBox(f, vec2(g*0.94), 0.07); float glaze = (vnoise(id*3.1 + f*4.0) - 0.5) * u_variation * 0.3; o = col * (1.0 + glaze); o += u_gloss*0.25*smoothstep(0.2, 0.0, length(f - vec2(-0.2, 0.22))); o *= 1.0 - u_depth*0.25*smoothstep(0.25, 0.48, max(abs(f.x),abs(f.y))); }
  else if (sh == 13){ int lay = int(u_layout + 0.5); if (lay == 0){ float sub = floor((f.x + 0.5)*3.0); vec3 ch = sub < 0.5 ? vec3(col.r,0,0) : sub < 1.5 ? vec3(0,col.g,0) : vec3(0,0,col.b); float sx = fract((f.x+0.5)*3.0) - 0.5; d = sdRoundBox(vec2(sx/3.0, f.y), vec2(0.11, g*0.9), 0.08); o = ch * 2.2; } else if (lay == 1){ d = sdBox(f, vec2(g*0.9, 0.18)); o = col * 1.6; } else { d = length(f) - g*0.8; o = col * 1.6; } o += col * u_glow * 0.6 * exp(-length(f)*4.0); }
  else if (sh == 14){ d = sdBox(f, vec2(g*0.95, g*0.6)); float bar = step(abs(f.y), 0.32) * step(f.x + 0.5, l + 0.02); o = mix(col*0.15, col*1.3, bar); o += u_glow*0.2*col; }
  else if (sh == 15){ float w = u_lineWidth*0.08 + 0.02; d = min(min(abs(f.x), abs(f.y)) - w*tone, length(f) - 0.16*tone); }
  else if (sh == 17){ int gi = int(u_glyph + 0.5); vec2 q = f; if (gi == 2 || (gi == 3 && hash(id) > 0.5)) q.y = -q.y; d = sdTri(q*vec2(1.0,1.15) + vec2(0.0,0.05), g*tone*0.9); if (gi >= 1) d = min(d, sdBox(q + vec2(0.0, 0.28), vec2(0.08, 0.16)*tone)); }
  float cov = 1.0 - smoothstep(-aa, aa, d);
  vec3 bg = sh == 12 ? u_grout : u_bgColor;
  vec3 res = mix(bg, o, cov);
  outColor = vec4(mix(src, clamp(res,0.,1.), u_blend), 1.0);
}` });
variant('pixelate', { id: 'pixel-circle', name: 'Circle', set: { toneScale: 0.25, depth: 0.35, shape: 1, gap: 0.12 }, motion: false });
variant('pixelate', { id: 'pixel-diamond', name: 'Diamond', set: { shape: 2, gap: 0.12 }, motion: false });
variant('pixelate', { id: 'pixel-triangle', name: 'Triangle', set: { shape: 17, gap: 0.04 }, motion: false });
variant('pixelate', { id: 'pixel-minus', name: 'Minus', set: { shape: 7 }, motion: false });
variant('pixelate', { id: 'pixel-beads', name: 'Beads', set: { shape: 8, gap: 0.12 }, motion: false });
variant('pixelate', { id: 'pixel-dice', name: 'Dice', set: { shape: 11, gap: 0.12, size: 24 }, motion: false });
variant('pixelate', { id: 'pixel-tracker', name: 'Pixel Tracker', set: { shape: 14, gap: 0.12 }, motion: false });
variant('pixelate', { id: 'ceramic-tile', name: 'Ceramic Tile', set: { shape: 12, gap: 0.12, size: 26 }, motion: false });

// Shared grid family: size / fill / density / exposure / scatter / colour / background / photo
const GRID_C = [['size', 'Size', 1, 100, 1, 50], ['fill', 'Fill', 0, 1, 0.01, 1], ['density', 'Density', 1, 10, 1, 8], ['exposure', 'Exposure', 0, 2, 0.01, 1], ['scatter', 'Scatter', 0, 1, 0.01, 0], ['color', 'Source color', 0, 1, 0.01, 1], ['background', 'Background', '#000000'], ['photo', 'Show photo', 0, 1, 0.01, 0], ['blend', 'Blend', 0, 1, 0.01, 1]];
const gridC = (over, extra = []) => GRID_C.map(t => over[t[0]] !== undefined ? (t.length === 3 ? [t[0], t[1], over[t[0]]] : [...t.slice(0, 5), over[t[0]]]) : t).concat(extra);
const GRID_HEAD = `
vec2 gP; float gS; vec2 gId; vec2 gF; vec3 gC; float gL; vec3 gSrc;
void gridSetup(float minPx, float maxPx){
  gP = gl_FragCoord.xy; gS = mix(maxPx, minPx, u_size/100.0) * scaleK() + 1.0;
  vec2 q = gP / gS; gId = floor(q); gF = fract(q) - 0.5;
  vec2 j = (hash2(gId) - 0.5) * u_scatter;
  gF -= j * 0.35;
  gC = texPx((gId + 0.5 + j*0.35) * gS); gSrc = tex(v_uv);
  float k = 0.6 + u_density * 0.1;
  gC = clamp(contrastC(gC * u_exposure, k + 0.4), 0.0, 1.0);
  gL = luma(gC);
}
vec3 gridColor(){ return mix(vec3(gL), gC, u_color); }
vec3 gridBg(){ return mix(u_background, gSrc, u_photo); }
vec4 gridFinish(vec3 r){ return vec4(mix(gSrc, clamp(r,0.,1.), u_blend), 1.0); }
`;
def({ id: 'pixel-art', name: 'Pixel Art', cat: 'Pixel', desc: 'Crisp game-style pixels with a limited palette.', c: gridC({ size: 80 }),
  motion: { def: 'flow', flow: [['exposure', 0.15]] },
  fs: GRID_HEAD + `void main(){ gridSetup(3.0, 40.0);
  vec3 c = floor(gridColor() * 6.0 + 0.5) / 6.0;
  float m = step(max(abs(gF.x), abs(gF.y)), 0.5*u_fill + 0.001);
  vec3 r = mix(gridBg(), c, m);
  r *= 1.0 - 0.12*step(0.42, max(gF.x, -gF.y)) * m;
  outColor = gridFinish(r); }` });
def({ id: 'dots', name: 'Dots', cat: 'Pixel', desc: 'Round dots sized by brightness.', c: gridC({}),
  motion: { def: 'breathe', swell: [['fill', 0.3, -1]] },
  fs: GRID_HEAD + `void main(){ gridSetup(4.0, 44.0);
  float r = sqrt(gL) * 0.5 * u_fill * 1.1;
  float m = 1.0 - smoothstep(r - 1.2/gS, r + 1.2/gS, length(gF));
  outColor = gridFinish(mix(gridBg(), gridColor(), m)); }` });
def({ id: 'crossstitch', name: 'Cross-Stitch', cat: 'Pixel', desc: 'Embroidered cross stitches on fabric.', c: gridC({ size: 20, background: '#0b0b0b' }, [['weave', 'Fabric', 0, 0.3, 0.01, 0.02]]),
  motion: { def: 'breathe', swell: [['fill', 0.25, -1]] },
  fs: GRID_HEAD + `void main(){ gridSetup(5.0, 36.0);
  vec2 f = gF; float w = 0.11 + 0.07*u_fill;
  float a = abs(f.x - f.y)*0.7071, b = abs(f.x + f.y)*0.7071;
  float lim = max(abs(f.x), abs(f.y)) - 0.44*u_fill;
  float s1 = max(a - w, lim), s2 = max(b - w, lim);
  float m = 1.0 - smoothstep(-0.02, 0.02, min(s1, s2));
  float thread = 0.7 + 0.3*sin((s1 < s2 ? (f.x + f.y) : (f.x - f.y)) * 40.0);
  float top = s2 < s1 ? 1.0 : 0.85;
  vec3 fabric = gridBg() + (step(0.5, fract(gP.x/3.0)) * step(0.5, fract(gP.y/3.0)) - 0.25) * u_weave;
  outColor = gridFinish(mix(fabric, gridColor() * thread * top * 1.1, m)); }` });
def({ id: 'led', name: 'LED', cat: 'Pixel', desc: 'Glowing LED wall pixels.', c: gridC({}, [['bloom', 'Bloom', 0, 2, 0.01, 1]]),
  motion: { def: 'pulse', swell: [['bloom', 0.3]] },
  fs: GRID_HEAD + `void main(){ gridSetup(5.0, 40.0);
  vec3 c = gridColor() * 1.35;
  float d = length(gF); float r = 0.36 * u_fill;
  float core = 1.0 - smoothstep(r - 0.06, r + 0.04, d);
  float halo = exp(-d*d*12.0) * u_bloom * 0.55;
  vec3 r2 = gridBg() + c * (core + halo);
  outColor = gridFinish(r2); }` });
def({ id: 'hex-grid', name: 'Hex Grid', cat: 'Pixel', desc: 'Honeycomb of glowing hexagons.', c: gridC({}, [['bloom', 'Bloom', 0, 2, 0.01, 1]]),
  motion: { def: 'pulse', swell: [['bloom', 0.3]] },
  fs: GRID_HEAD + `void main(){
  float s = mix(40.0, 5.0, u_size/100.0) * scaleK() + 1.0; vec2 P = gl_FragCoord.xy;
  vec2 r = vec2(1.0, 1.7320508), h = r*0.5;
  vec2 a = mod(P/s, r) - h, b = mod(P/s - h, r) - h;
  vec2 f = dot(a,a) < dot(b,b) ? a : b; vec2 id = P/s - f;
  vec3 c = clamp(contrastC(texPx(id*s) * u_exposure, 1.0 + u_density*0.1), 0.0, 1.0); vec3 src = tex(v_uv);
  vec3 col = mix(vec3(luma(c)), c, u_color);
  float d = sdHex(f.yx, 0.46*u_fill);
  float m = 1.0 - smoothstep(-0.03, 0.03, d);
  float glow = exp(-max(d, 0.0)*18.0) * u_bloom * 0.4;
  vec3 bg = mix(u_background, src, u_photo);
  vec3 o = bg + col * (m*(0.85 + 0.3*smoothstep(0.0, -0.4, d)) + glow);
  outColor = vec4(mix(src, clamp(o,0.,1.), u_blend), 1.0); }` });
def({ id: 'crystallize', name: 'Crystallize', cat: 'Pixel', desc: 'Stained-glass crystal cells.',
  c: [['size', 'Cell size', 6, 90, 1, 26], ['irregularity', 'Irregularity', 0, 1, 0.01, 0.85], ['leading', 'Leading', 0, 1, 0.01, 0], ['leadColor', 'Leading colour', '#14161f'], ['facet', 'Facet shading', 0, 1, 0.01, 0.25], ['blend', 'Blend', 0, 1, 0.01, 1]],
  motion: { def: 'flow', swell: [['irregularity', 0.4, -1]], flow: [['irregularity', 0.3], ['facet', 0.25]] },
  fs: `void main(){
  float s = u_size * scaleK(); vec2 P = gl_FragCoord.xy / s;
  vec4 v = voronoi(P, u_irregularity);
  vec2 cen = voronoiCenter(P, u_irregularity);
  vec3 c = texPx(cen * s);
  float sh = 1.0 + (dot(normalize(P - cen + 1e-4), vec2(0.6, 0.8)) * v.x) * u_facet * 0.8;
  c *= sh;
  float lead = 1.0 - smoothstep(0.0, 0.02 + u_leading*0.12, v.z);
  c = mix(c, u_leadColor, lead * step(0.001, u_leading));
  outColor = vec4(mix(tex(v_uv), clamp(c,0.,1.), u_blend), 1.0);
}` });
def({ id: 'facets', name: 'Facets', cat: 'Pixel', desc: 'Low-poly triangulated facets.', isNew: true,
  c: [['size', 'Triangle size', 8, 140, 1, 30], ['jitter', 'Irregularity', 0, 1, 0.01, 0.85], ['edges', 'Edges', 0, 1, 0.01, 0.22], ['edgeColor', 'Edge colour', '#ffffff'], ['shading', 'Facet light', 0, 1, 0.01, 0.35], ['saturation', 'Saturation', 0, 2, 0.01, 1.1], ['blend', 'Blend', 0, 1, 0.01, 1]],
  fs: `
vec2 vtx(vec2 id){ return id + (hash2(id) - 0.5) * u_jitter * 0.8; }
float edgeD(vec2 p, vec2 a, vec2 b){ return sdSeg(p, a, b); }
float sideT(vec2 p, vec2 a, vec2 b){ return (b.x-a.x)*(p.y-a.y) - (b.y-a.y)*(p.x-a.x); }
void main(){
  float s = u_size * scaleK(); vec2 P = gl_FragCoord.xy / s;
  vec2 id = floor(P);
  vec2 a = vtx(id), b = vtx(id + vec2(1,0)), c = vtx(id + vec2(0,1)), d = vtx(id + vec2(1,1));
  // choose the triangle of the quad (split along a-d) containing P; fall back to neighbours by distance
  vec2 t0, t1, t2;
  if (sideT(P, a, d) > 0.0){ t0 = a; t1 = d; t2 = c; } else { t0 = a; t1 = b; t2 = d; }
  vec2 cen = (t0 + t1 + t2) / 3.0;
  vec3 col = texPx(cen * s);
  col = saturateC(col, u_saturation);
  vec3 n = normalize(cross(vec3(t1 - t0, luma(texPx(t1*s)) - luma(texPx(t0*s))), vec3(t2 - t0, luma(texPx(t2*s)) - luma(texPx(t0*s)))));
  float light = dot(n, normalize(vec3(-0.4, 0.6, 0.7)));
  col *= 1.0 + (light - 0.6) * u_shading * 1.2;
  float e = min(min(edgeD(P, t0, t1), edgeD(P, t1, t2)), edgeD(P, t2, t0));
  col = mix(col, u_edgeColor, (1.0 - smoothstep(0.0, 0.03, e)) * u_edges);
  outColor = vec4(mix(tex(v_uv), clamp(col,0.,1.), u_blend), 1.0);
}` });
def({ id: 'lego', name: 'LEGO', cat: 'Pixel', desc: 'Your image rebuilt in plastic bricks.',
  c: [['size', 'Size', 1, 100, 1, 50], ['fill', 'Fill', 0, 1, 0.01, 1], ['density', 'Density', 1, 10, 1, 8], ['exposure', 'Exposure', 0, 2, 0.01, 0.99], ['scatter', 'Scatter', 0, 1, 0.01, 0], ['color', 'Source color', 0, 1, 0.01, 1], ['opacity', 'LEGO Opacity', 0, 1, 0.01, 1],
    ['blendMode', 'Blending mode', ['Normal', 'Screen', 'Multiply', 'Overlay', 'Add', 'Lighten', 'Darken'], 0], ['backdropMode', 'Backdrop', ['Original Image', 'Solid / Gradient'], 0], ['backdrop', 'Photo Opacity', 0, 1, 0.01, 0.5], ['background', 'Background', '#000000'], ['background2', 'BG Gradient', '#000000'], ['bgAngle', 'BG Angle', 0, 360, 1, 135], ['blend', 'Blend', 0, 1, 0.01, 1]],
  motion: { def: 'breathe', swell: [['exposure', 0.12]] },
  fs: `void main(){
  float s = mix(46.0, 6.0, u_size/100.0) * scaleK() + 2.0; vec2 P = gl_FragCoord.xy;
  vec2 id = floor(P/s); vec2 f = fract(P/s) - 0.5;
  vec3 c = clamp(contrastC(texPx((id + 0.5)*s) * u_exposure, 0.6 + u_density*0.1), 0.0, 1.0);
  c = mix(vec3(luma(c)), c, u_color);
  c = floor(c*5.0 + 0.5)/5.0;
  vec3 brick = c * (0.86 + 0.14*smoothstep(0.5, 0.35, max(f.x, -f.y)));
  brick *= 1.0 - 0.3*smoothstep(0.42, 0.5, max(abs(f.x), abs(f.y)));
  float stud = length(f) - 0.27*u_fill;
  float shadow = smoothstep(0.06, -0.02, length(f + vec2(-0.05, 0.06)) - 0.28*u_fill);
  brick = mix(brick, brick*0.7, shadow * (1.0 - smoothstep(0.02, -0.02, stud)));
  float lit = clamp(dot(normalize(f + 1e-4), vec2(-0.7, 0.7)), -1.0, 1.0);
  brick = mix(brick, brick * (1.0 + 0.25*lit) + 0.1*smoothstep(0.2, 0.0, length(f - vec2(-0.1, 0.12))), smoothstep(0.02, -0.02, stud));
  vec3 src = tex(v_uv);
  vec3 bg;
  if (u_backdropMode < 0.5) bg = mix(u_background, discBlur(u_texture, v_uv, 12.0*scaleK()), u_backdrop);
  else { vec2 dd = vec2(cos(radians(u_bgAngle)), sin(radians(u_bgAngle))); bg = mix(u_background, u_background2, clamp(dot(v_uv - 0.5, dd) + 0.5, 0.0, 1.0)); }
  vec3 r = mix(bg, blendMode(bg, brick, u_blendMode), u_opacity);
  outColor = vec4(mix(src, clamp(r,0.,1.), u_blend), 1.0);
}` });
def({ id: 'lattice', name: 'Lattice', cat: 'Pixel', desc: 'Nodes and links woven from your image.',
  c: [['nodeShape', 'Node shape', ['Circle', 'Square', 'Diamond', 'Cross', 'None'], 0], ['lineStyle', 'Line style', ['Solid', 'Dashed', 'Dotted', 'Long dash'], 0], ['size', 'Size', 1, 100, 1, 65], ['fill', 'Fill', 0, 1, 0.01, 0.8], ['density', 'Density', 1, 10, 1, 8], ['exposure', 'Exposure', 0, 2, 0.01, 1], ['scatter', 'Scatter', 0, 1, 0.01, 0], ['color', 'Source color', 0, 1, 0.01, 1], ['background', 'Background', '#000000'], ['photo', 'Show photo', 0, 1, 0.01, 0], ['nodeSize', 'Node size', 0, 12, 0.1, 5], ['lineWidth', 'Line width', 0, 8, 0.1, 3], ['diagonals', 'Diagonals', 0, 1, 0.01, 0.3], ['glow', 'Glow', 0, 1, 0.01, 0.5], ['blend', 'Blend', 0, 1, 0.01, 1]],
  motion: { def: 'breathe', swell: [['lineWidth', 0.25]] },
  fs: GRID_HEAD + `
float dashMask(float t, float len){ int st = int(u_lineStyle + 0.5); if (st == 0) return 1.0; float p = st == 1 ? 0.25 : st == 2 ? 0.12 : 0.45; return step(fract(t * len / p), 0.55); }
void main(){ gridSetup(8.0, 60.0);
  vec2 P = gP / gS; vec2 id = floor(P + 0.5);
  float acc = 0.0; vec3 colAcc = vec3(0.0);
  float lw = u_lineWidth * 0.02;
  for (int j=-1;j<=1;j++) for (int i=-1;i<=1;i++){
    vec2 a = id + vec2(i,j); vec2 ja = (hash2(a)-0.5)*u_scatter*0.5;
    vec3 ca = clamp(texPx((a + ja)*gS) * u_exposure, 0.0, 1.0); float la = luma(ca);
    vec3 cola = mix(vec3(la), ca, u_color);
    for (int k=0;k<4;k++){
      vec2 nb = k==0 ? vec2(1,0) : k==1 ? vec2(0,1) : k==2 ? vec2(1,1) : vec2(1,-1);
      if (k >= 2 && hash(a + nb*7.0) > u_diagonals) continue;
      vec2 b = a + nb; vec2 jb = (hash2(b)-0.5)*u_scatter*0.5;
      float lb = luma(texPx((b + jb)*gS));
      float w = lw * (0.2 + (la + lb)*0.5) * u_fill;
      vec2 pa = a + ja, pb = b + jb; vec2 pp = P;
      float d = sdSeg(pp, pa, pb);
      float t = clamp(dot(pp - pa, pb - pa)/dot(pb-pa,pb-pa), 0.0, 1.0);
      float m = (1.0 - smoothstep(w, w + 0.03, d)) * dashMask(t, length(pb-pa));
      if (m > acc){ acc = m; colAcc = cola; }
    }
    int ns = int(u_nodeShape + 0.5);
    if (ns < 4){
      vec2 q = P - (a + ja); float r = u_nodeSize * 0.02 * (0.3 + la);
      float d = ns == 0 ? length(q) - r : ns == 1 ? sdBox(q, vec2(r*0.85)) : ns == 2 ? (abs(q.x)+abs(q.y)) - r*1.2 : min(sdBox(q, vec2(r, r*0.3)), sdBox(q, vec2(r*0.3, r)));
      float m = 1.0 - smoothstep(0.0, 0.03, d);
      if (m > acc){ acc = m; colAcc = cola * 1.15; }
    }
  }
  vec3 r = gridBg() + colAcc * acc;
  r += colAcc * u_glow * 0.25 * smoothstep(0.0, 1.0, acc);
  outColor = gridFinish(r); }` });
