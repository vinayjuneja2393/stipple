// ---------- ARTISTIC ----------
const KUWAHARA = `
vec3 kuwahara(sampler2D t, vec2 uv, float r, out float var){
  vec3 m[4]; vec3 s[4];
  for (int k=0;k<4;k++){ m[k] = vec3(0); s[k] = vec3(0); }
  float n = 0.0;
  for (int j=0;j<=4;j++) for (int i=0;i<=4;i++){
    vec2 o = vec2(float(i), float(j)) * r / 4.0 / u_resolution;
    vec3 a = texture(t, uv + vec2(-o.x, -o.y)).rgb; m[0] += a; s[0] += a*a;
    vec3 b = texture(t, uv + vec2( o.x, -o.y)).rgb; m[1] += b; s[1] += b*b;
    vec3 c = texture(t, uv + vec2(-o.x,  o.y)).rgb; m[2] += c; s[2] += c*c;
    vec3 d = texture(t, uv + vec2( o.x,  o.y)).rgb; m[3] += d; s[3] += d*d;
    n += 1.0;
  }
  float best = 1e9; vec3 res = vec3(0);
  for (int k=0;k<4;k++){ vec3 mu = m[k]/n; vec3 v = abs(s[k]/n - mu*mu); float sv = v.r + v.g + v.b; if (sv < best){ best = sv; res = mu; } }
  var = best; return res;
}`;
def({ id: 'watercolor', name: 'Watercolor', cat: 'Artistic', desc: 'Wet washes, granulation and darkened edges.',
  c: [['wetness', 'Wetness', 0, 1, 0.01, 0.6], ['bleed', 'Color Bleed', 0, 1, 0.01, 0.4], ['granulate', 'Granulation', 0, 1, 0.01, 0.35], ['edgeDarken', 'Edge Darken', 0, 1, 0.01, 0.55], ['paperTexture', 'Paper Texture', 0, 1, 0.01, 0.2], ['paper', 'Paper', '#f5f0e8'], ['blend', 'Blend', 0, 1, 0.01, 1]],
  passes: [
KUWAHARA + `void main(){ float v; vec2 w = (vec2(fbm(gl_FragCoord.xy*0.01), fbm(gl_FragCoord.xy*0.01 + 5.0)) - 0.5) * u_bleed * 30.0 * scaleK() / u_resolution; outColor = vec4(kuwahara(u_texture, v_uv + w, (3.0 + u_wetness*8.0)*scaleK(), v), 1.0); }`,
`void main(){ outColor = vec4(discBlur(u_texture, v_uv, (1.0 + u_wetness*4.0)*scaleK()), 1.0); }`,
`void main(){ vec3 src = texIn(v_uv); vec3 c = tex(v_uv); vec2 P = gl_FragCoord.xy;
  c = mix(c, c*0.85 + 0.15, 0.3);
  float e = length(sobel(u_texture, v_uv, 2.0*scaleK()));
  c *= 1.0 - smoothstep(0.02, 0.25, e) * u_edgeDarken * 0.45;
  float gran = fbm(P*0.25) * fbm(P*0.05 + 3.0);
  c *= 1.0 - gran * u_granulate * 0.5 * (1.0 - luma(c));
  float pw = fbm(P*0.03)*0.6 + hash(P)*0.4;
  vec3 paper = u_paper * (1.0 - u_paperTexture*0.12*pw);
  vec3 r = paper * mix(vec3(1.0), c / max(vec3(0.9), u_paper), 1.0);
  r = mix(r, c * paper, 0.6);
  outColor = vec4(mix(src, clamp(r,0.,1.), u_blend), 1.0); }`] });

def({ id: 'oil-paint', name: 'Oil Paint', cat: 'Artistic', desc: 'Thick impasto brushwork with shine.',
  c: [['brushSize', 'Brush Size', 2, 12, 1, 5], ['sharpness', 'Sharpness', 0, 1, 0.01, 0.5], ['shine', 'Shine', 0, 1, 0.01, 0.3], ['saturation', 'Saturation', 0.8, 2, 0.01, 1.2], ['blend', 'Blend', 0, 1, 0.01, 1]],
  fs: KUWAHARA + `void main(){ vec3 src = tex(v_uv); float v; float r = u_brushSize * 1.6 * scaleK();
  vec2 g = sobel(u_texture, v_uv, r*0.5); vec2 dir = normalize(vec2(-g.y, g.x) + 1e-4);
  vec3 c = kuwahara(u_texture, v_uv, r, v);
  vec3 s = vec3(0); for (int i=-4;i<=4;i++) s += texture(u_texture, v_uv + dir*float(i)*r*0.25/u_resolution).rgb; s /= 9.0;
  c = mix(s, c, 0.5 + u_sharpness*0.5);
  c = clamp(saturateC(c, u_saturation), 0.0, 1.0);
  float h = luma(c); vec2 n2 = sobel(u_texture, v_uv, 1.0*scaleK()); float spec = pow(max(0.0, dot(normalize(vec3(-n2*3.0, 1.0)), normalize(vec3(-0.4, 0.5, 0.75)))), 12.0);
  c += spec * u_shine * 0.35;
  c *= 0.95 + 0.1*vnoise(gl_FragCoord.xy*0.3 + dir*5.0);
  outColor = vec4(mix(src, clamp(c,0.,1.), u_blend), 1.0); }` });

def({ id: 'charcoal', name: 'Charcoal', cat: 'Artistic', desc: 'Smudged charcoal drawing on textured paper.',
  c: [['pressure', 'Pressure', 0, 1, 0.01, 0.7], ['smudge', 'Smudge', 0, 1, 0.01, 0.3], ['detail', 'Detail', 0, 1, 0.01, 0.5], ['grain', 'Paper Grain', 0, 1, 0.01, 0.45], ['paper', 'Paper', '#f0ebe0'], ['charcoalColor', 'Charcoal', '#1c1410'], ['blend', 'Blend', 0, 1, 0.01, 1]],
  fs: `void main(){ vec3 src = tex(v_uv); vec2 P = gl_FragCoord.xy; float k = scaleK();
  vec3 b = discBlur(u_texture, v_uv, (1.0 + u_smudge*10.0)*k);
  float l = luma(mix(src, b, u_smudge));
  float e = length(sobel(u_texture, v_uv, (1.0 + (1.0-u_detail)*2.0)*k));
  float tone = pow(1.0 - l, 1.3) * (0.55 + u_pressure*0.7) + smoothstep(0.08, 0.3, e) * u_detail * 0.7;
  float stroke = vnoise(vec2(P.x*0.02 + P.y*0.08, P.y*0.02 - P.x*0.02)/k);
  float paper = fbm(P*0.25/k) * 0.7 + hash(P)*0.3;
  float cov = smoothstep(0.18, 0.85, tone * (0.85 + 0.3*stroke) - (paper - 0.5)*u_grain*0.45);
  vec3 r = mix(u_paper * (1.0 - paper*u_grain*0.08), u_charcoalColor, cov);
  outColor = vec4(mix(src, r, u_blend), 1.0); }` });

def({ id: 'chalk-pastel', name: 'Chalk Pastel', cat: 'Artistic', desc: 'Chalky strokes on a coloured board.',
  c: [['pressure', 'Pressure', 0, 1, 0.01, 0.55], ['grain', 'Board Grain', 0, 1, 0.01, 0.6], ['colorize', 'Color', 0, 1, 0.01, 0.18], ['soften', 'Soften', 0, 1, 0.01, 0.15], ['paper', 'Board Color', '#1c3b2c'], ['blend', 'Blend', 0, 1, 0.01, 1]],
  fs: `void main(){ vec3 src = tex(v_uv); vec2 P = gl_FragCoord.xy; float k = scaleK();
  vec3 c = mix(src, discBlur(u_texture, v_uv, 6.0*k), u_soften);
  float l = luma(c);
  float board = fbm(P*0.3/k)*0.6 + hash(P)*0.4;
  float stroke = vnoise(vec2(P.x*0.05 + P.y*0.03, P.y*0.12)/k);
  float cov = smoothstep(board*u_grain, board*u_grain + 0.25, l * (0.5 + u_pressure) * (0.8 + 0.4*stroke));
  vec3 chalk = mix(vec3(0.95, 0.95, 0.92), clamp(saturateC(c, 1.4)*1.3, 0.0, 1.0), u_colorize + 0.25);
  vec3 r = mix(u_paper * (0.9 + 0.2*board), chalk, cov);
  outColor = vec4(mix(src, r, u_blend), 1.0); }` });

def({ id: 'cutout', name: 'Cutout', cat: 'Artistic', desc: 'Flat paper cut-out shapes with outlines.',
  c: [['levels', 'Levels', 2, 16, 1, 4], ['simplicity', 'Simplicity', 0, 1, 0.01, 0.8], ['edgeWidth', 'Edge Width', 0, 6, 0.1, 1.5], ['edgeFidelity', 'Edge Fidelity', 0, 1, 0.01, 0.9], ['edgeColor', 'Edge Color', '#1a1418'], ['colorBoost', 'Color Boost', 0, 1, 0.01, 0.2], ['blend', 'Blend', 0, 1, 0.01, 1]],
  passes: [
`void main(){ outColor = vec4(gaussAxis(u_texture, v_uv, vec2(1,0), u_simplicity*8.0*scaleK()), 1.0); }`,
`void main(){ outColor = vec4(gaussAxis(u_texture, v_uv, vec2(0,1), u_simplicity*8.0*scaleK()), 1.0); }`,
`void main(){ vec3 src = texIn(v_uv); vec3 c = tex(v_uv);
  vec3 hsv = rgb2hsv(c); hsv.z = floor(hsv.z * u_levels + 0.5) / u_levels; hsv.y = clamp(floor(hsv.y * u_levels + 0.5)/u_levels * (1.0 + u_colorBoost), 0.0, 1.0); hsv.x = floor(hsv.x * 12.0 + 0.5)/12.0;
  vec3 q = hsv2rgb(hsv);
  vec2 g = sobel(u_texture, v_uv, max(u_edgeWidth, 0.5)*scaleK());
  float e = smoothstep(0.08 + (1.0 - u_edgeFidelity)*0.3, 0.2 + (1.0 - u_edgeFidelity)*0.3, length(g)) * step(0.05, u_edgeWidth);
  q = mix(q, u_edgeColor, e);
  outColor = vec4(mix(src, q, u_blend), 1.0); }`] });

def({ id: 'pen-ink', name: 'Pen & Ink', cat: 'Artistic', desc: 'Contours, hatching, stipple or manga ink.',
  c: [['style', 'Style', ['Contour', 'Crosshatch', 'Stipple', 'Manga'], 0], ['lineWeight', 'Line Weight', 0, 1, 0.01, 0.45], ['density', 'Density', 0, 1, 0.01, 0.55], ['detail', 'Detail', 0, 1, 0.01, 0.5], ['inkColor', 'Ink', '#1a2e6b'], ['paper', 'Paper', '#f8f4ec'], ['blend', 'Blend', 0, 1, 0.01, 1]],
  fs: `void main(){ vec3 src = tex(v_uv); vec2 P = gl_FragCoord.xy; float k = scaleK();
  float l = luma(src); float e = length(sobel(u_texture, v_uv, (1.0 + (1.0 - u_detail)*2.5)*k));
  float edge = smoothstep(0.15, 0.35 - u_lineWeight*0.15, e);
  int st = int(u_style + 0.5); float ink = edge;
  float dark = clamp((1.0 - l) * (0.5 + u_density), 0.0, 1.0);
  if (st == 0){ float c1 = abs(fract(l*6.0*(0.5 + u_density)) - 0.5); ink = max(ink, (1.0 - smoothstep(0.02, 0.04 + u_lineWeight*0.04, c1)) * step(l, 0.85)); }
  else if (st == 1){ float sp = 6.0*k; float w = 0.1 + u_lineWeight*0.25;
    float h1 = step(abs(fract((P.x + P.y)/sp) - 0.5), w) * step(0.25, dark);
    float h2 = step(abs(fract((P.x - P.y)/sp) - 0.5), w) * step(0.5, dark);
    float h3 = step(abs(fract(P.x/sp) - 0.5), w) * step(0.75, dark);
    ink = max(ink, max(h1, max(h2, h3))); }
  else if (st == 2){ float cell = (2.0 + (1.0 - u_density)*3.0)*k; vec2 id = floor(P/cell); vec2 f = fract(P/cell) - 0.5 + (hash2(id) - 0.5)*0.6; float r = sqrt(dark)*0.45*(0.6 + u_lineWeight*0.8); ink = max(ink, step(hash(id), dark*1.3) * (1.0 - smoothstep(r - 0.08, r, length(f)))); }
  else { vec2 q = rot(0.785) * P / (5.0*k); float dt = 1.0 - smoothstep(0.0, 0.1, length(fract(q)-0.5) - sqrt(dark)*0.4); float black = step(0.78, dark);
    float speed = step(abs(fract(P.y/(4.0*k)) - 0.5), 0.12) * step(0.55, dark) * step(dark, 0.78);
    ink = max(max(ink, black), max(dt * step(0.3, dark) * step(dark, 0.78), speed*0.0)); }
  vec3 r = mix(u_paper, u_inkColor, clamp(ink, 0.0, 1.0));
  outColor = vec4(mix(src, r, u_blend), 1.0); }` });

def({ id: 'gouache', name: 'Gouache', cat: 'Artistic', desc: 'Opaque matte paint with simplified forms.',
  c: [['simplify', 'Simplify', 0, 1, 0.01, 0.6], ['edges', 'Edges', 0, 1, 0.01, 0.4], ['textureAmount', 'Texture', 0, 1, 0.01, 0.3], ['matte', 'Matte', 0, 1, 0.01, 0.4], ['blend', 'Blend', 0, 1, 0.01, 1]],
  fs: KUWAHARA + `void main(){ vec3 src = tex(v_uv); float v; vec2 P = gl_FragCoord.xy;
  vec3 c = kuwahara(u_texture, v_uv, (2.0 + u_simplify*9.0)*scaleK(), v);
  vec3 hsv = rgb2hsv(c); hsv.z = floor(hsv.z*8.0 + 0.5)/8.0*0.5 + hsv.z*0.5; c = hsv2rgb(hsv);
  c = mix(c, c*0.9 + 0.08, u_matte); c = mix(c, saturateC(c, 0.85), u_matte*0.5);
  float e = length(sobel(u_texture, v_uv, 1.5*scaleK())); c *= 1.0 - smoothstep(0.1, 0.4, e) * u_edges * 0.5;
  c *= 1.0 - (fbm(P*0.08) - 0.5) * u_textureAmount * 0.25;
  outColor = vec4(mix(src, clamp(c,0.,1.), u_blend), 1.0); }` });

def({ id: 'blueprint', name: 'Blueprint', cat: 'Artistic', desc: 'Technical blueprint lines on a grid.',
  c: [['edgeStrength', 'Line intensity', 0, 1, 0.01, 0.6], ['lineThickness', 'Line thickness', 0, 1, 0.01, 0.3], ['gridSize', 'Grid size', 10, 100, 1, 40], ['gridThickness', 'Grid thickness', 1, 8, 1, 1], ['gridOpacity', 'Grid opacity', 0, 1, 0.01, 0.25], ['subGridDivider', 'Sub-grid', 0, 8, 1, 0], ['blueTone', 'Blueprint color', '#0d3b73'], ['blend', 'Blend', 0, 1, 0.01, 1]],
  fs: `void main(){ vec3 src = tex(v_uv); vec2 P = gl_FragCoord.xy; float k = scaleK();
  float e = length(sobel(u_texture, v_uv, (1.0 + u_lineThickness*3.0)*k));
  float line = smoothstep(0.1, 0.35, e) * (0.4 + u_edgeStrength);
  float gs = u_gridSize * k; vec2 g = abs(fract(P/gs + 0.5) - 0.5) * gs;
  float grid = 1.0 - smoothstep(u_gridThickness*0.5*k, u_gridThickness*0.5*k + 1.0, min(g.x, g.y));
  float sub = 0.0; if (u_subGridDivider > 0.5){ float ss = gs / (u_subGridDivider + 1.0); vec2 h = abs(fract(P/ss + 0.5) - 0.5)*ss; sub = (1.0 - smoothstep(0.3*k, 0.3*k + 1.0, min(h.x, h.y))) * 0.4; }
  vec3 bg = u_blueTone * (0.9 + 0.1*fbm(P*0.01));
  vec3 r = bg + vec3(0.85, 0.92, 1.0) * clamp(max(grid, sub) * u_gridOpacity + line, 0.0, 1.0) * 0.9;
  r += (luma(src) - 0.5) * 0.08;
  outColor = vec4(mix(src, clamp(r,0.,1.), u_blend), 1.0); }` });

def({ id: 'double-exposure', name: 'Double Exposure', cat: 'Artistic', desc: 'A second image fills the silhouette.',
  c: [['image', 'Image', 'image'], ['blendMode', 'Blend Mode', ['Screen', 'Lighten', 'Multiply', 'Overlay', 'Soft Light', 'Add'], 0], ['opacity', 'Opacity', 0, 1, 0.01, 0.85], ['silhouette', 'Silhouette', 0, 1, 0.01, 0.6], ['contrast', 'Contrast', 0, 1, 0.01, 0.2], ['scale', 'Scale', 0.4, 3, 0.01, 1], ['offsetX', 'Offset X', -0.5, 0.5, 0.01, 0], ['offsetY', 'Offset Y', -0.5, 0.5, 0.01, 0], ['rotate', 'Rotation', -180, 180, 1, 0]],
  fs: `void main(){ vec3 src = tex(v_uv);
  vec2 frame = u_resolution; vec2 img = u_imageLoaded > 0.5 ? max(u_imageRes, vec2(1.0)) : frame;
  vec2 p = (v_uv - 0.5 - vec2(u_offsetX, -u_offsetY)) * frame; p = rot(radians(u_rotate)) * p / max(u_scale, 0.05);
  float cover = max(frame.x/img.x, frame.y/img.y); vec2 uv = p/(img*cover) + 0.5;
  vec3 second = u_imageLoaded > 0.5 ? texture(u_image, clamp(uv, 0.0, 1.0)).rgb : hueShift(tex(clamp(vec2(1.0 - uv.x, uv.y), 0.0, 1.0)), 0.5);
  second = contrastC(second, 1.0 + u_contrast*1.5);
  int m = int(u_blendMode + 0.5); int bm = m == 0 ? 1 : m == 1 ? 5 : m == 2 ? 2 : m == 3 ? 3 : m == 4 ? 8 : 4;
  float l = luma(src); float mask = mix(1.0, 1.0 - smoothstep(0.35, 0.92, l), u_silhouette);
  vec3 b = blendMode(src, second, float(bm));
  vec3 filled = mix(b, mix(b, second*(0.55 + l*0.6), 0.5), u_silhouette*mask);
  outColor = vec4(mix(src, clamp(filled,0.,1.), u_opacity*mask), 1.0); }` });

def({ id: 'edge-trace', name: 'Edge Trace', cat: 'Artistic', desc: 'Glowing traced edges.',
  c: [['threshold', 'Threshold', 0, 1, 0.01, 0.2], ['thickness', 'Thickness', 1, 6, 0.1, 1.5], ['color', 'Line color', '#ffffff'], ['background', 'Background', ['Black', 'Original', 'Paper'], 0], ['glow', 'Glow', 0, 1, 0.01, 0.2], ['blend', 'Blend', 0, 1, 0.01, 1]],
  fs: `void main(){ vec3 src = tex(v_uv); float k = scaleK();
  float e = length(sobel(u_texture, v_uv, u_thickness*k));
  float m = smoothstep(u_threshold*0.5, u_threshold*0.5 + 0.15, e);
  float halo = smoothstep(u_threshold*0.3, u_threshold*0.3 + 0.4, length(sobel(u_texture, v_uv, u_thickness*k*4.0))) * u_glow;
  int b = int(u_background + 0.5); vec3 bg = b == 0 ? vec3(0.0) : b == 1 ? src * 0.6 : vec3(0.96, 0.95, 0.92);
  vec3 lc = b == 2 && luma(u_color) > 0.8 ? vec3(0.08) : u_color;
  vec3 r = bg + lc * halo * 0.6; r = mix(r, lc, m);
  outColor = vec4(mix(src, clamp(r,0.,1.), u_blend), 1.0); }` });

def({ id: 'crosshatch', name: 'Cross-hatch', cat: 'Artistic', desc: 'Layered pen hatching by tone.',
  c: [['spacing', 'Line spacing', 3, 24, 0.5, 7], ['weight', 'Line weight', 0.05, 0.8, 0.01, 0.34], ['layers', 'Hatch layers', 1, 4, 1, 4], ['angle', 'Base angle', 0, 3.1415, 0.01, 0.6], ['ink', 'Ink', '#15151f'], ['paper', 'Paper', '#f7f3e8'], ['jitter', 'Hand wobble', 0, 1, 0.01, 0.35], ['blend', 'Blend', 0, 1, 0.01, 1]],
  motion: { def: 'breathe', swell: [['weight', 0.2]] },
  fs: `void main(){ vec3 src = tex(v_uv); vec2 P = gl_FragCoord.xy; float k = scaleK(); float l = luma(src);
  float ink = 0.0; int n = int(u_layers + 0.5);
  for (int i = 0; i < 4; i++){ if (i >= n) break; float a = u_angle + float(i) * 0.785;
    vec2 q = rot(a) * P; float wob = (vnoise(q*0.02/k + float(i)) - 0.5) * u_jitter * 3.0;
    float d = abs(fract((q.y + wob*u_spacing*k) / (u_spacing*k)) - 0.5);
    float lim = 1.0 - (float(i) + 1.0) / (float(n) + 1.0);
    float on = smoothstep(lim + 0.05, lim - 0.05, l);
    ink = max(ink, (1.0 - smoothstep(u_weight*0.5 - 0.05, u_weight*0.5 + 0.05, d)) * on); }
  vec3 r = mix(u_paper, u_ink, ink);
  outColor = vec4(mix(src, r, u_blend), 1.0); }` });

def({ id: 'emboss', name: 'Emboss', cat: 'Artistic', desc: 'Raised relief lit from an angle.',
  c: [['depth', 'Depth', 0.2, 8, 0.1, 2.4], ['angle', 'Light angle', 0, 6.283, 0.01, 0.785], ['relief', 'Relief', 0, 2.5, 0.01, 1], ['colorize', 'Keep colour', 0, 1, 0.01, 0], ['blend', 'Blend', 0, 1, 0.01, 1]],
  fs: `void main(){ vec3 src = tex(v_uv); vec2 g = sobel(u_texture, v_uv, u_depth*scaleK()*0.7);
  vec2 L = vec2(cos(u_angle), sin(u_angle)); float e = 0.5 + dot(g, L) * u_relief * 0.8;
  vec3 r = mix(vec3(e), src * (e*1.4 + 0.1), u_colorize);
  outColor = vec4(mix(src, clamp(r,0.,1.), u_blend), 1.0); }` });

def({ id: 'contours', name: 'Topographic', cat: 'Artistic', desc: 'Contour map lines from brightness.',
  c: [['levels', 'Contour count', 3, 40, 1, 14], ['thickness', 'Line thickness', 0.2, 3, 0.05, 0.9], ['smoothing', 'Smoothing', 0, 8, 0.1, 2], ['fill', 'Band fill', 0, 1, 0.01, 0.35], ['lineColor', 'Line', '#0e2a24'], ['baseColor', 'Base', '#e9e2cf'], ['indexEvery', 'Index line every', 0, 10, 1, 5], ['blend', 'Blend', 0, 1, 0.01, 1]],
  motion: { def: 'flow', swell: [['thickness', 0.25]], flow: [['levels', 0.08]] },
  fs: `void main(){ vec3 src = tex(v_uv); vec3 b = u_smoothing > 0.05 ? discBlur(u_texture, v_uv, u_smoothing*3.0*scaleK()) : src;
  float h = luma(b) * u_levels; float f = fract(h); float w = fwidth(h) * u_thickness;
  float line = 1.0 - smoothstep(w*0.5, w*1.5, min(f, 1.0 - f));
  float idx = floor(h + 0.5); float isIndex = u_indexEvery > 0.5 ? step(mod(idx, u_indexEvery), 0.5) : 0.0;
  line = max(line, isIndex * (1.0 - smoothstep(w, w*2.5, min(f, 1.0 - f))));
  vec3 band = mix(u_baseColor, mix(u_baseColor, src, 0.6), u_fill) * (0.9 + 0.1*floor(h)/u_levels);
  vec3 r = mix(band, u_lineColor, line);
  outColor = vec4(mix(src, r, u_blend), 1.0); }` });

def({ id: 'kuwahara', name: 'Painterly', cat: 'Artistic', desc: 'Kuwahara paint filter.',
  c: [['radius', 'Brush radius', 2, 9, 1, 5], ['sharpness', 'Edge keep', 0, 1, 0.01, 0.6], ['saturation', 'Saturation', 0.6, 2, 0.01, 1.15], ['blend', 'Blend', 0, 1, 0.01, 1]],
  fs: KUWAHARA + `void main(){ vec3 src = tex(v_uv); float v; vec3 c = kuwahara(u_texture, v_uv, u_radius*1.6*scaleK(), v);
  c = mix(c, src, (1.0 - u_sharpness)*0.15); c = clamp(saturateC(c, u_saturation), 0.0, 1.0);
  outColor = vec4(mix(src, c, u_blend), 1.0); }` });
