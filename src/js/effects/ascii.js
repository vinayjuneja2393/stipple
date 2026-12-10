// ---------- ASCII ----------
const CHARSETS = ['Classic ASCII — . , ; : + = * % #', 'Numeric — 0 1 2 3 4 5 6', 'Hacker — . + * x 0 X #', 'Signal — . : ; - = + x', 'Symbols — . : ○ ◇ ✦ × ∆', 'Alpha — t i x j z n e', 'Blocky — ░ ▒ ▓ █ ■ □', 'Thin — · ∙ ∘ ○ ◌ ◍', 'Japanese — ア イ ウ エ オ カ キ', 'Brutal — . : = 8 0', 'Retro — . , : ; | ! *', 'Pixel — . : + # ▖ ▞', 'Tech Mono — · : = + - *', 'Flora — △ ▽ V C Z O'];
const charsetChars = i => ' ' + CHARSETS[Math.max(0, Math.min(CHARSETS.length - 1, Math.round(i)))].split('— ')[1].split(' ').join('');
const glyphFn = c => ({ chars: charsetChars(c.charset ?? 0), font: Math.round(c.charset) === 8 ? '"Noto Sans JP", "Hiragino Sans", "Yu Gothic", sans-serif' : null });
const ASCII_CELL = `
// returns glyph coverage for a cell; idx in [0, count)
float asciiGlyph(float l, vec2 cellUV){ float n = u_glyphCount; float idx = floor(clamp(l, 0.0, 0.999) * n); return glyphSample(idx, cellUV); }
`;
def({ id: 'ascii', name: 'ASCII Blur', cat: 'ASCII', desc: 'Characters over a softly blurred photo.',
  c: [['region', 'Characters on', ['Most colorful', 'Brightest areas', 'Darkest areas', 'Everywhere'], 2], ['charset', 'Characters', CHARSETS, 1], ['colorMode', 'Color', ['Original', 'White', 'Black', 'Green', 'Amber'], 0], ['blendMode', 'Blending mode', ['Normal', 'Screen', 'Multiply', 'Overlay', 'Add', 'Lighten', 'Darken'], 4],
    ['size', 'Size', 1, 100, 1, 20], ['fill', 'Coverage', 0, 1, 0.01, 1], ['softness', 'Edge softness', 0, 1, 0.01, 1], ['gap', 'Gap', 0, 1, 0.01, 0.2], ['exposure', 'Exposure', 0, 2, 0.01, 1.2], ['scatter', 'Scatter', 0, 1, 0.01, 0], ['opacity', 'ASCII Opacity', 0, 1, 0.01, 1], ['backdrop', 'Photo Opacity', 0, 1, 0.01, 0.8], ['backgroundBlur', 'Background Blur', 0, 1, 0.01, 0.1], ['background', 'Background', '#000000'], ['blend', 'Blend', 0, 1, 0.01, 1]],
  glyphs: glyphFn,
  passes: [
`void main(){ outColor = vec4(gaussAxis(u_texture, v_uv, vec2(1,0), u_backgroundBlur*30.0*scaleK()), 1.0); }`,
`void main(){ outColor = vec4(gaussAxis(u_texture, v_uv, vec2(0,1), u_backgroundBlur*30.0*scaleK()), 1.0); }`,
ASCII_CELL + `void main(){
  vec3 src = texIn(v_uv);
  vec3 bg = mix(u_background, tex(v_uv), u_backdrop);
  float s = mix(4.0, 40.0, u_size/100.0) * scaleK() + 3.0;
  vec2 P = gl_FragCoord.xy; vec2 id = floor(P/s); vec2 f = fract(P/s);
  vec2 j = (hash2(id) - 0.5) * u_scatter;
  vec3 c = texture(u_input, ((id + 0.5 + j*0.5) * s) / u_resolution).rgb;
  float l = clamp(luma(c) * u_exposure, 0.0, 1.0);
  vec3 hsv = rgb2hsv(c);
  int reg = int(u_region + 0.5);
  float w = reg == 0 ? hsv.y * hsv.z * 1.6 : reg == 1 ? l : reg == 2 ? 1.0 - l : 1.0;
  float th = 1.0 - u_fill;
  float mask = smoothstep(th - 0.3*u_softness - 0.001, th + 0.3*u_softness + 0.001, w);
  vec2 g = (f - 0.5) / max(1.0 - u_gap*0.6, 0.2) + 0.5;
  float gl = (g.x < 0.0 || g.y < 0.0 || g.x > 1.0 || g.y > 1.0) ? 0.0 : asciiGlyph(l, g);
  int cm = int(u_colorMode + 0.5);
  vec3 ink = cm == 0 ? clamp(c*1.3, 0.0, 1.0) : cm == 1 ? vec3(1.0) : cm == 2 ? vec3(0.0) : cm == 3 ? vec3(0.2, 1.0, 0.35) : vec3(1.0, 0.7, 0.15);
  vec3 layer = blendMode(bg, ink, u_blendMode);
  vec3 r = mix(bg, layer, gl * mask * u_opacity);
  outColor = vec4(mix(src, r, u_blend), 1.0);
}`] });

def({ id: 'ascii-glow', name: 'ASCII Glow', cat: 'ASCII', desc: 'Glowing terminal characters and boxes.',
  c: [['glyphStyle', 'Glyphs', ['Boxes', 'Characters'], 0], ['charset', 'Characters', CHARSETS, 2], ['palette', 'Color', ['Original', 'White', 'Amber', 'Phosphor', 'Cyan', 'Magenta', 'Red', 'Inferno', 'Synthwave', 'Aurora'], 0], ['size', 'Size', 1, 100, 1, 70], ['contrast', 'Contrast', -1, 1, 0.01, 0.2], ['gap', 'Gap', 0, 1, 0.01, 0.1], ['exposure', 'Exposure', 0, 2, 0.01, 1.25], ['glow', 'Glow', 0, 1, 0.01, 0.6], ['ghost', 'Ghost grid', 0, 1, 0.01, 0.35], ['background', 'Background', '#05060a'], ['blend', 'Blend', 0, 1, 0.01, 1]],
  glyphs: glyphFn,
  fs: ASCII_CELL + `
vec3 palC(float t, vec3 c){
  int p = int(u_palette + 0.5);
  if (p == 0) return clamp(c*1.25, 0.0, 1.0);
  if (p == 1) return vec3(t);
  if (p == 2) return vec3(1.0, 0.68, 0.18) * t;
  if (p == 3) return vec3(0.25, 1.0, 0.45) * t;
  if (p == 4) return vec3(0.2, 0.9, 1.0) * t;
  if (p == 5) return vec3(1.0, 0.25, 0.85) * t;
  if (p == 6) return vec3(1.0, 0.18, 0.15) * t;
  if (p == 7) return ramp4(t, vec3(0.05,0.0,0.1), vec3(0.6,0.05,0.3), vec3(1.0,0.45,0.05), vec3(1.0,0.95,0.6));
  if (p == 8) return ramp4(t, vec3(0.1,0.0,0.25), vec3(0.6,0.1,0.8), vec3(1.0,0.3,0.6), vec3(0.3,0.95,1.0));
  return ramp4(t, vec3(0.0,0.1,0.2), vec3(0.0,0.6,0.5), vec3(0.3,1.0,0.6), vec3(0.85,0.6,1.0));
}
void main(){
  vec3 src = tex(v_uv);
  float s = mix(30.0, 5.0, u_size/100.0) * scaleK() + 3.0;
  vec2 P = gl_FragCoord.xy; vec2 id = floor(P/s); vec2 f = fract(P/s);
  vec3 c = texPx((id + 0.5)*s);
  float l = clamp((luma(c)*u_exposure - 0.5)*(1.0 + u_contrast) + 0.5, 0.0, 1.0);
  vec2 g = (f - 0.5) / max(1.0 - u_gap*0.7, 0.2) + 0.5;
  float inside = step(0.0, g.x)*step(0.0, g.y)*step(g.x, 1.0)*step(g.y, 1.0);
  float m;
  if (u_glyphStyle < 0.5){ float r = 0.45 * sqrt(l); m = 1.0 - smoothstep(r - 0.04, r + 0.02, max(abs(g.x-0.5), abs(g.y-0.5))); }
  else m = asciiGlyph(l, g) * inside;
  float ghost = (u_glyphStyle < 0.5 ? (1.0 - smoothstep(0.42, 0.45, max(abs(g.x-0.5), abs(g.y-0.5)))) - (1.0 - smoothstep(0.38, 0.41, max(abs(g.x-0.5), abs(g.y-0.5)))) : glyphSample(u_glyphCount - 1.0, g) * inside) * u_ghost * 0.12;
  vec3 col = palC(l, c);
  // glow: sample neighbour cells' brightness
  float halo = 0.0;
  for (int j=-1;j<=1;j++) for (int i=-1;i<=1;i++){ vec2 nid = id + vec2(i,j); float nl = luma(texPx((nid+0.5)*s))*u_exposure; vec2 d = (P/s) - (nid + 0.5); halo += nl * exp(-dot(d,d)*2.2); }
  vec3 r = u_background + col * (m + ghost) + palC(clamp(l*1.2,0.,1.), c) * halo * u_glow * 0.18;
  outColor = vec4(mix(src, clamp(r,0.,1.), u_blend), 1.0);
}` });

def({ id: 'ascii-tiles', name: 'ASCII Tiles', cat: 'ASCII', desc: 'Data-mosaic tiles in mixed sizes with digits.',
  c: [['palette', 'Palette', ['Signal', 'Cyberpunk', 'Hologram', 'Matrix', 'Plasma', 'Solar', 'Arctic', 'Acid', 'Graphite', 'Source'], 9], ['emphasis', 'Big tiles on', ['Brightest areas', 'Darkest areas'], 1], ['charset', 'Characters', CHARSETS, 2], ['size', 'Size', 1, 100, 1, 36], ['coverage', 'Coverage', 0, 1, 0.01, 1], ['cluster', 'Cluster size', 0, 1, 0.01, 1], ['threshold', 'Threshold', 0, 1, 0.01, 0.6], ['minTile', 'Smallest tile', 0.1, 1, 0.01, 0.1], ['tileGap', 'Tile gap', 0, 0.4, 0.01, 0.1], ['corner', 'Corner radius', 0, 1, 0.01, 0],
    ['digitOpacity', 'Digit opacity', 0, 1, 0.01, 1], ['photoColor', 'Photo color', 0, 1, 0.01, 1], ['photoBrightness', 'Photo brightness', 0, 1, 0.01, 1], ['tint', 'Photo tint', '#ff2a6d'], ['tintAmount', 'Tint amount', 0, 1, 0.01, 0], ['dotGrid', 'Dot grid', 0, 1, 0.01, 0], ['seed', 'Seed', 0, 100, 1, 0], ['blend', 'Blend', 0, 1, 0.01, 1]],
  glyphs: glyphFn,
  fs: ASCII_CELL + `
vec3 tilePal(float t, vec3 c){
  int p = int(u_palette + 0.5);
  if (p == 9) return c;
  if (p == 0) return ramp3(t, vec3(0.02,0.03,0.05), vec3(0.9,0.2,0.1), vec3(1.0,0.95,0.85));
  if (p == 1) return ramp3(t, vec3(0.05,0.0,0.12), vec3(1.0,0.1,0.55), vec3(0.2,0.95,1.0));
  if (p == 2) return ramp3(t, vec3(0.0,0.05,0.12), vec3(0.3,0.6,1.0), vec3(0.9,1.0,1.0));
  if (p == 3) return ramp3(t, vec3(0.0,0.04,0.0), vec3(0.0,0.6,0.15), vec3(0.6,1.0,0.6));
  if (p == 4) return ramp3(t, vec3(0.1,0.0,0.3), vec3(0.9,0.1,0.6), vec3(1.0,0.85,0.3));
  if (p == 5) return ramp3(t, vec3(0.15,0.02,0.0), vec3(1.0,0.45,0.0), vec3(1.0,0.95,0.6));
  if (p == 6) return ramp3(t, vec3(0.02,0.06,0.12), vec3(0.4,0.75,0.95), vec3(0.95,0.98,1.0));
  if (p == 7) return ramp3(t, vec3(0.05,0.0,0.1), vec3(0.4,1.0,0.0), vec3(1.0,0.2,0.9));
  return ramp3(t, vec3(0.05), vec3(0.4), vec3(0.92));
}
void main(){
  vec3 src = tex(v_uv);
  float base = mix(6.0, 28.0, u_size/100.0) * scaleK() + 2.0;
  vec2 P = gl_FragCoord.xy; float sd = u_seed * 3.17;
  float s = base * 4.0; vec2 id = floor(P/s); float lvl = 2.0;
  for (int i = 0; i < 2; i++){
    vec3 c = texPx((id + 0.5)*s); float l = luma(c);
    float want = u_emphasis < 0.5 ? l : 1.0 - l;
    bool big = want > u_threshold && hash(id + sd + lvl) < u_cluster;
    if (big) break;
    s *= 0.5; id = floor(P/s); lvl -= 1.0;
  }
  float minS = base * mix(0.5, 1.0, u_minTile);
  if (s < minS){ s = minS; id = floor(P/s); }
  vec2 f = fract(P/s);
  vec3 c = texPx((id + 0.5)*s); float l = luma(c);
  vec3 col = tilePal(l, mix(vec3(l), c, u_photoColor) * u_photoBrightness);
  col = mix(col, col * u_tint * 1.4, u_tintAmount);
  float gap = u_tileGap * 0.5;
  vec2 q = f - 0.5;
  float d = sdRoundBox(q, vec2(0.5 - gap), u_corner * (0.5 - gap));
  float tileM = (1.0 - smoothstep(-0.01, 0.01, d)) * step(hash(id + sd + 9.0), u_coverage);
  vec2 g = (f - 0.5) / (1.0 - gap*2.0) * 1.1 + 0.5;
  float digit = asciiGlyph(fract(l*3.7 + hash(id + sd)*0.5), g) * step(0.0, g.x)*step(g.x,1.0)*step(0.0,g.y)*step(g.y,1.0);
  vec3 ink = luma(col) > 0.5 ? vec3(0.03) : vec3(0.97);
  vec3 r = vec3(0.02);
  vec2 dg = fract(P/(base*0.5)) - 0.5;
  r += (1.0 - smoothstep(0.05, 0.1, length(dg))) * u_dotGrid * 0.25;
  r = mix(r, col, tileM);
  r = mix(r, ink, digit * tileM * u_digitOpacity);
  outColor = vec4(mix(src, clamp(r,0.,1.), u_blend), 1.0);
}` });

def({ id: 'pixel-menagerie', name: 'Pixel Creatures', cat: 'ASCII', desc: 'Koi, jellyfish, bees and more, made of pixels and type. They swim over your image and scatter from your cursor.', isNew: true,
  c: [['creature', 'Animal', ['Koi', 'Butterflies', 'Jellyfish', 'Octopus', 'Sea turtles', 'Swallows', 'Bees', 'Crabs'], 0], ['mixed', 'Mix species', false], ['count', 'Count', 1, 32, 1, 10], ['size', 'Size', 0.3, 2.5, 0.01, 1], ['cell', 'Cell size', 3, 24, 0.5, 8], ['pace', 'Pace', 0, 3, 0.01, 1], ['direction', 'Direction', -180, 180, 1, 0], ['spread', 'Spread', 0, 2, 0.01, 1], ['sway', 'Wiggle', 0, 1, 0.01, 0.5], ['scatter', 'Cursor scatter', 0, 1, 0.01, 0.7],
    ['palette', 'Colour', ['Natural', 'From photo', 'Ink', 'Two-tone'], 0], ['ink', 'Ink', '#f4f1ea'], ['accent', 'Accent', '#ff5a3c'], ['trails', 'ASCII trails', 0, 1, 0.01, 0.7], ['trailLength', 'Trail length', 1, 12, 1, 7], ['backdrop', 'Backdrop', ['Photo', 'Pixel photo', 'Night', 'Solid', 'Mono photo'], 0], ['pond', 'Pond colour', '#0d1016'], ['dim', 'Dim backdrop', 0, 1, 0.01, 0.3], ['grid', 'Grid', 0, 1, 0.01, 0.35], ['gridColor', 'Grid colour', '#050609'], ['shadow', 'Shadows', 0, 1, 0.01, 0.5], ['seed', 'Seed', 0, 100, 1, 7], ['blend', 'Blend', 0, 1, 0.01, 1]],
  glyphs: () => ({ chars: ' .:-=+*#%@', font: null }),
  motion: { def: 'flow', swell: [['sway', 0.4]], clock: true },
  fs: ASCII_CELL + `
// One creature in its local frame (x forward), returns vec2(sdf, colourKey 0..1)
vec2 creature(vec2 p, int kind, float t, float sway){
  float w = sin(t*6.0 - p.x*5.0) * 0.12 * sway;
  if (kind == 0){ // koi
    vec2 q = p; q.y += w * (0.5 - q.x);
    float body = length(q * vec2(0.55, 1.6)) - 0.22;
    vec2 tq = q - vec2(-0.48, 0.0); float tail = max(abs(tq.y) - (-tq.x)*0.9 - 0.02, max(tq.x - 0.02, -tq.x - 0.22));
    float fin = length((q - vec2(0.05, sign(q.y)*0.16)) * vec2(2.2, 3.5)) - 0.12;
    float d = min(min(body, tail), fin);
    float spot = step(0.55, vnoise(q*7.0 + 3.0));
    return vec2(d, spot);
  }
  if (kind == 1){ // butterfly
    vec2 q = p; float flap = 0.55 + 0.45*abs(sin(t*9.0)); q.y /= flap;
    float wing = min(length((vec2(q.x - 0.05, abs(q.y) - 0.22)) * vec2(1.2, 0.9)) - 0.22, length(vec2(q.x + 0.14, abs(q.y) - 0.16)*1.3) - 0.16);
    float body = sdBox(p, vec2(0.2, 0.025));
    return vec2(min(wing, body), step(0.0, q.x));
  }
  if (kind == 2){ // jellyfish (moves up/right)
    vec2 q = p.yx; q.x = -q.x; float pulse = 1.0 + 0.15*sin(t*4.0);
    float bell = max(length(q * vec2(1.0, 1.4) / pulse) - 0.24, -q.y - 0.02);
    float tent = 1e3; for (int i=0;i<4;i++){ float x = -0.15 + float(i)*0.1; float yy = q.y + 0.02; float wave = sin(yy*18.0 + t*5.0 + float(i))*0.03; tent = min(tent, max(abs(q.x - x - wave) - 0.015, max(yy, -yy - 0.45))); }
    return vec2(min(bell, tent), step(q.y, 0.0));
  }
  if (kind == 3){ // octopus
    vec2 q = p.yx; q.x = -q.x;
    float head = length((q - vec2(0.0, 0.12)) * vec2(1.0, 0.85)) - 0.2;
    float arms = 1e3; for (int i=0;i<6;i++){ float x = -0.2 + float(i)*0.08; float yy = q.y + 0.05; float c = sin(yy*12.0 + t*4.0 + float(i)*1.3)*0.05*(1.0 - yy*2.0); arms = min(arms, max(abs(q.x - x*(1.0 - yy*1.5) - c) - 0.025, max(yy - 0.02, -yy - 0.38))); }
    return vec2(min(head, arms), step(0.0, q.y));
  }
  if (kind == 4){ // turtle
    float shell = length(p * vec2(0.9, 1.15)) - 0.25;
    float head = length(p - vec2(0.3, 0.0)) - 0.08;
    float fl = sin(t*3.0)*0.08;
    float flip = min(length((p - vec2(0.12, 0.25 + fl)) * vec2(1.5, 3.0)) - 0.12, length((p - vec2(0.12, -0.25 - fl)) * vec2(1.5, 3.0)) - 0.12);
    float pat = step(0.12, voronoi(p*9.0, 0.6).z);
    return vec2(min(min(shell, head), flip), shell < 0.0 ? pat : 0.3);
  }
  if (kind == 5){ // swallow
    vec2 q = p; float flap = sin(t*10.0)*0.12;
    float body = length(q * vec2(0.8, 2.2)) - 0.12;
    float wing = max(abs(abs(q.y) - 0.22 - flap*sign(q.y)*0.0) - 0.05 + q.x*0.25, abs(q.x + 0.02) - 0.08 - (0.3 - abs(q.y))*0.2);
    wing = max(abs(q.x - 0.0 + abs(q.y)*0.6) - 0.05, abs(q.y) - 0.38 - flap);
    float tail = max(abs(abs(q.y) - (-q.x - 0.15)*0.6) - 0.02, max(q.x + 0.12, -q.x - 0.42));
    return vec2(min(min(body, wing), tail), step(0.0, q.y*0.0 + q.x - 0.05));
  }
  if (kind == 6){ // bee
    float body = length(p * vec2(0.75, 1.15)) - 0.15;
    float stripes = step(0.5, fract(p.x * 7.0));
    float wing = length((vec2(p.x + 0.02, abs(p.y) - 0.14 - 0.03*sin(t*30.0))) * vec2(1.4, 1.0)) - 0.11;
    return vec2(min(body, wing), body < 0.0 ? stripes : 0.5);
  }
  // crab
  float body = length(p * vec2(1.0, 1.35)) - 0.18;
  float legs = 1e3; for (int i=0;i<3;i++){ float x = -0.1 + float(i)*0.1; legs = min(legs, abs(abs(p.y) - 0.2 - abs(p.x - x)*0.3 - 0.03*sin(t*8.0 + float(i))) - 0.02 + max(0.0, abs(p.x - x) - 0.04)); }
  float claw = length(vec2(p.x - 0.24, abs(p.y) - 0.17)) - 0.07;
  return vec2(min(min(body, legs), claw), step(0.0, body));
}
vec3 natural(int kind, float key){
  if (kind == 0) return mix(vec3(1.0, 0.45, 0.12), vec3(0.98, 0.96, 0.92), key);
  if (kind == 1) return mix(vec3(0.15, 0.45, 1.0), vec3(1.0, 0.6, 0.1), key);
  if (kind == 2) return mix(vec3(0.85, 0.55, 1.0), vec3(0.4, 0.9, 1.0), key);
  if (kind == 3) return mix(vec3(0.9, 0.25, 0.35), vec3(1.0, 0.55, 0.5), key);
  if (kind == 4) return mix(vec3(0.25, 0.45, 0.2), vec3(0.6, 0.75, 0.35), key);
  if (kind == 5) return mix(vec3(0.12, 0.14, 0.25), vec3(0.95, 0.9, 0.85), key);
  if (kind == 6) return mix(vec3(1.0, 0.8, 0.1), vec3(0.1, 0.08, 0.05), key);
  return mix(vec3(0.95, 0.35, 0.15), vec3(1.0, 0.6, 0.3), key);
}
void main(){
  vec2 P = gl_FragCoord.xy; float k = scaleK();
  float cs = u_cell * k + 1.0;
  vec2 cid = floor(P / cs); vec2 cf = fract(P / cs);
  vec2 C = (cid + 0.5) * cs;               // cell centre px
  vec2 uvC = C / u_resolution;
  vec3 photo = tex(uvC);
  vec3 src = tex(v_uv);
  int bd = int(u_backdrop + 0.5);
  vec3 bg = bd == 0 ? src : bd == 1 ? photo : bd == 2 ? mix(vec3(0.02,0.03,0.07), photo*0.25, 0.4) : bd == 3 ? u_pond : vec3(luma(src));
  bg *= 1.0 - u_dim;
  float gl = 1.0 - smoothstep(0.0, 0.08, min(cf.x, cf.y));
  bg = mix(bg, u_gridColor, gl * u_grid);
  float asp = u_resolution.x / u_resolution.y;
  vec2 p = vec2(uvC.x * asp, uvC.y);
  float t = u_clock * u_pace + u_time * 0.0;
  vec2 dir = vec2(cos(radians(u_direction)), sin(radians(u_direction)));
  vec2 mouse = u_mouse / u_resolution; mouse.x *= asp;
  float bestD = 1e3; vec2 hit = vec2(1e3, 0.0); int hitKind = 0; float trail = 0.0; float shadowM = 0.0;
  int N = int(u_count + 0.5);
  for (int i = 0; i < 32; i++){
    if (i >= N) break;
    float fi = float(i) + u_seed * 7.13;
    vec3 h = hash3(vec2(fi, 3.7));
    int kind = u_mixed > 0.5 ? int(floor(h.z * 8.0)) : int(u_creature + 0.5);
    float sc = (0.10 + h.x * 0.06) * u_size;
    float sp = (0.03 + h.y * 0.04) * (kind == 2 || kind == 3 ? 0.5 : 1.0);
    // path: travel along dir with a meander, wrapping around the frame
    float along = fract(h.x + t * sp * 0.6) * (asp + 0.6) - 0.3;
    float lane = (h.y - 0.5) * u_spread + 0.5;
    vec2 pos = vec2(0.5*asp, 0.5) + dir * (along - 0.5*asp) + vec2(-dir.y, dir.x) * ((lane - 0.5) + 0.08*sin(t*0.7 + fi));
    vec2 vel = dir + vec2(-dir.y, dir.x) * 0.08*0.7*cos(t*0.7 + fi) * 0.5;
    // cursor scatter
    vec2 away = pos - mouse; float md = length(away);
    pos += normalize(away + 1e-4) * u_scatter * 0.18 * exp(-md*md*30.0);
    float ang = atan(vel.y, vel.x);
    vec2 lp = rot(-ang) * (p - pos) / sc;
    // swap rotation sign convention
    lp = vec2(dot(p - pos, normalize(vel)), dot(p - pos, vec2(-normalize(vel).y, normalize(vel).x))) / sc;
    vec2 cr = creature(lp, kind, t + fi, u_sway * 2.0);
    if (cr.x < bestD){ bestD = cr.x; hit = cr; hitKind = kind; }
    // shadow (offset)
    vec2 lps = vec2(dot(p - pos - vec2(0.012,-0.018), normalize(vel)), dot(p - pos - vec2(0.012,-0.018), vec2(-normalize(vel).y, normalize(vel).x))) / sc;
    shadowM = max(shadowM, step(creature(lps, kind, t + fi, u_sway*2.0).x, 0.0));
    // trail behind
    if (lp.x < -0.3 && lp.x > -0.3 - u_trailLength * 0.25 && abs(lp.y) < 0.08 + (-lp.x)*0.05) trail = max(trail, (1.0 - (-lp.x - 0.3)/(u_trailLength*0.25)) * u_trails);
  }
  vec3 col = bg * (1.0 - shadowM * u_shadow * 0.45);
  int pal = int(u_palette + 0.5);
  if (bestD < 0.0){
    vec3 cc = pal == 0 ? natural(hitKind, hit.y) : pal == 1 ? clamp(saturateC(photo, 1.6)*1.4, 0.0, 1.0) : pal == 2 ? u_ink : mix(u_ink, u_accent, hit.y);
    float shade = 0.75 + 0.25 * cf.y;
    col = cc * shade;
    // ASCII texture inside the creature
    float g = glyphSample(floor(clamp(0.4 + hit.y*0.5, 0.0, 0.99) * u_glyphCount), cf);
    col = mix(col, col * 0.55, g * 0.6);
  } else if (trail > 0.0){
    float g = glyphSample(floor(hash(cid + floor(t*6.0)) * u_glyphCount), cf);
    col = mix(col, u_ink, g * trail);
  }
  outColor = vec4(mix(src, clamp(col,0.,1.), u_blend), 1.0);
}` });
