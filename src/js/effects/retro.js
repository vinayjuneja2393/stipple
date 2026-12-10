// ---------- RETRO ----------
def({ id: 'retro-gaming', name: 'Retro Gaming', cat: 'Retro', desc: 'Arcade pixels with console palettes and CRT glow.',
  c: [['pixelSize', 'Pixel Size', 2, 40, 1, 12], ['palette', 'Palette', ['Arcade', 'Synthwave', 'NES', 'Ice Fire', 'Lava', 'SNES 16-bit', 'Genesis'], 0], ['colorBoost', 'Color Boost', 0, 1, 0.01, 1], ['glow', 'Glow', 0, 1, 0.01, 0.56], ['scanlines', 'Scanlines', 0, 1, 0.01, 1], ['edges', 'Edge Energy', 0, 1, 0.01, 1]],
  passes: [
`vec3 pal(vec3 c, int p){
  vec3 hsv = rgb2hsv(c);
  if (p == 0){ hsv.y = min(1.0, hsv.y*1.6); hsv.z = floor(hsv.z*5.0 + 0.5)/5.0; hsv.x = floor(hsv.x*8.0 + 0.5)/8.0; return hsv2rgb(hsv); }
  if (p == 1) return ramp4(luma(c), vec3(0.08,0.02,0.2), vec3(0.6,0.1,0.7), vec3(1.0,0.3,0.6), vec3(0.3,0.95,1.0));
  if (p == 2){ return floor(c*3.0 + 0.5)/3.0 * vec3(1.0, 0.95, 0.9); }
  if (p == 3) return ramp4(luma(c), vec3(0.0,0.05,0.25), vec3(0.0,0.6,1.0), vec3(1.0,0.4,0.0), vec3(1.0,0.95,0.6));
  if (p == 4) return ramp4(luma(c), vec3(0.08,0.0,0.0), vec3(0.6,0.05,0.0), vec3(1.0,0.45,0.0), vec3(1.0,0.95,0.4));
  if (p == 5) return floor(c*5.0 + 0.5)/5.0;
  return floor(c*4.0 + 0.5)/4.0 * vec3(1.0, 1.0, 1.1);
}
void main(){ float px = u_pixelSize * scaleK() * 0.6 + 1.0; vec2 cell = floor(gl_FragCoord.xy / px);
  vec3 c = tex((cell + 0.5) * px / u_resolution); c = clamp(saturateC(c, 1.0 + u_colorBoost*0.8), 0.0, 1.0);
  vec3 q = pal(c, int(u_palette + 0.5));
  float e = length(sobel(u_texture, (cell + 0.5)*px/u_resolution, px));
  q = mix(q, vec3(0.02), smoothstep(0.35, 0.7, e) * u_edges * 0.8);
  outColor = vec4(q, 1.0); }`,
`void main(){ vec3 c = tex(v_uv); vec3 g = discBlur(u_texture, v_uv, 6.0*scaleK());
  c += g * u_glow * 0.6;
  float sl = 0.5 + 0.5*sin(gl_FragCoord.y * PI / max(1.5, 1.5*scaleK()));
  c *= 1.0 - u_scanlines * 0.35 * (1.0 - sl);
  outColor = vec4(clamp(c,0.,1.), 1.0); }`] });

const MONTHS = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
def({ id: 'camcorder', name: 'Camcorder', cat: 'Retro', desc: '90s camcorder with REC, battery and timestamp.',
  c: [['warmth', 'Warmth', 0, 1, 0.01, 0.55], ['bleed', 'Color Bleed', 0, 1, 0.01, 0.45], ['interlace', 'Interlacing', 0, 1, 0.01, 0.35], ['grunge', 'Tape Grunge', 0, 1, 0.01, 0.4], ['markerStyle', 'Frame Markers', ['Focus Box', 'Viewfinder Corners', 'Full Frame', 'Rule of Thirds', 'Safe Area', 'Crosshair'], 1], ['markers', 'Marker Opacity', 0, 1, 0.01, 0.7], ['rec', 'REC Indicator', 0, 1, 0.01, 1], ['battery', 'Battery HUD', 0, 1, 0.01, 0.9], ['date', 'Timestamp', 0, 1, 0.01, 1],
    ['clockHour', 'Hour', 0, 23, 1, 22], ['clockMinute', 'Minute', 0, 59, 1, 24], ['clockSecond', 'Second', 0, 59, 1, 8], ['month', 'Month', MONTHS, 8], ['day', 'Day', 1, 31, 1, 26], ['year', 'Year', 1980, 2030, 1, 1998]],
  hudLive: true,
  hud: (x, c, w, h, t) => {
    const k = Math.max(w, h) / 1000, pad = 40 * k;
    const font = (s) => `${Math.round(s * k)}px "Space Mono", ui-monospace, Menlo, monospace`;
    x.shadowColor = 'rgba(0,0,0,.55)'; x.shadowBlur = 4 * k; x.fillStyle = '#fff'; x.strokeStyle = '#fff'; x.lineWidth = 2.5 * k;
    const ms = Math.round(c.markerStyle);
    x.globalAlpha = c.markers;
    const L = 46 * k, m = pad * 1.4;
    if (ms === 1 || ms === 0) { [[m, m, 1, 1], [w - m, m, -1, 1], [m, h - m, 1, -1], [w - m, h - m, -1, -1]].forEach(([px, py, sx, sy]) => { x.beginPath(); x.moveTo(px, py + sy * L); x.lineTo(px, py); x.lineTo(px + sx * L, py); x.stroke(); }); }
    if (ms === 0) { const b = Math.min(w, h) * 0.16; x.strokeRect(w / 2 - b, h / 2 - b * 0.7, b * 2, b * 1.4); }
    if (ms === 2) x.strokeRect(m, m, w - 2 * m, h - 2 * m);
    if (ms === 3) { x.lineWidth = 1.2 * k; [1, 2].forEach(i => { x.beginPath(); x.moveTo(w * i / 3, 0); x.lineTo(w * i / 3, h); x.moveTo(0, h * i / 3); x.lineTo(w, h * i / 3); x.stroke(); }); }
    if (ms === 4) { x.setLineDash([10 * k, 8 * k]); x.strokeRect(w * 0.1, h * 0.1, w * 0.8, h * 0.8); x.setLineDash([]); }
    if (ms === 5 || ms === 1) { const s = 16 * k; x.beginPath(); x.moveTo(w / 2 - s, h / 2); x.lineTo(w / 2 + s, h / 2); x.moveTo(w / 2, h / 2 - s); x.lineTo(w / 2, h / 2 + s); x.stroke(); }
    x.globalAlpha = c.rec;
    if (Math.floor(t * 1.2) % 2 === 0) { x.fillStyle = '#ff2b2b'; x.beginPath(); x.arc(pad + 14 * k, pad + 22 * k, 11 * k, 0, Math.PI * 2); x.fill(); }
    x.fillStyle = '#fff'; x.font = font(34); x.textBaseline = 'middle'; x.fillText('REC', pad + 34 * k, pad + 23 * k);
    x.globalAlpha = c.battery;
    const bw = 64 * k, bh = 28 * k, bx = w - pad - bw - 8 * k, by = pad + 9 * k;
    x.lineWidth = 2.5 * k; x.strokeRect(bx, by, bw, bh); x.fillRect(bx + bw, by + bh * 0.3, 6 * k, bh * 0.4);
    for (let i = 0; i < 3; i++) x.fillRect(bx + 5 * k + i * (bw - 10 * k) / 3, by + 5 * k, (bw - 10 * k) / 3 - 4 * k, bh - 10 * k);
    x.globalAlpha = c.date;
    const two = n => String(Math.round(n)).padStart(2, '0');
    const sec = (Math.round(c.clockSecond) + Math.floor(t)) % 60;
    x.font = font(32); x.textBaseline = 'alphabetic';
    x.fillText(`${MONTHS[Math.round(c.month)] || 'SEP'}. ${two(c.day)} ${Math.round(c.year)}`, pad, h - pad);
    const hr = Math.round(c.clockHour), ap = hr >= 12 ? 'PM' : 'AM';
    x.textAlign = 'right'; x.fillText(`${ap} ${two(((hr + 11) % 12) + 1)}:${two(c.clockMinute)}:${two(sec)}`, w - pad, h - pad); x.textAlign = 'left';
    x.globalAlpha = 1;
  },
  fs: `void main(){ vec2 P = gl_FragCoord.xy; float k = scaleK(); vec2 uv = v_uv;
  float field = mod(floor(P.y / max(1.0, k)), 2.0);
  uv.x += (field - 0.5) * u_interlace * 2.0 * k / u_resolution.x;
  float off = u_bleed * 6.0 * k / u_resolution.x;
  vec3 c = vec3(tex(uv + vec2(off, 0)).r, tex(uv).g, tex(uv - vec2(off*0.5, 0)).b);
  vec3 b = discBlur(u_texture, uv, 2.0*k); c = mix(c, vec3(luma(c)) + (b - luma(b)), u_bleed*0.6);
  c *= vec3(1.0 + u_warmth*0.15, 1.0 + u_warmth*0.03, 1.0 - u_warmth*0.15);
  c = contrastC(c, 0.92) + 0.03;
  c *= 1.0 - u_interlace * 0.12 * field;
  c += (hash(P + fract(u_time)*91.0) - 0.5) * u_grunge * 0.12;
  c += step(0.997, hash(vec2(floor(P.y/(3.0*k)), floor(u_time*12.0)))) * u_grunge * 0.4;
  c *= smoothstep(1.0, 0.35, length((v_uv - 0.5) * vec2(1.2, 1.0))) * 0.25 + 0.75;
  vec4 hud = texture(u_hud, v_uv); c = c * (1.0 - hud.a) + hud.rgb;
  outColor = vec4(clamp(c,0.,1.), 1.0); }` });

def({ id: 'game-boy', name: 'Game Boy', cat: 'Retro', desc: 'Four-shade handheld LCD.',
  c: [['pixelSize', 'Pixel Size', 1, 50, 1, 14], ['palette', 'Palette', ['DMG Green', 'Pocket Gray', 'Amber', 'Light Teal', 'Berry', 'Ice'], 0], ['dither', 'Dither', 0, 1, 0.01, 0.4], ['contrast', 'Contrast', -1, 1, 0.01, 0.2], ['brightness', 'Brightness', -0.5, 0.5, 0.01, 0], ['grid', 'Grid', 0, 1, 0.01, 0.6], ['lcdGhost', 'LCD Shading', 0, 1, 0.01, 0.2]],
  fs: `vec3 gb(int p, int i){
  if (p == 0) return i==0?vec3(.06,.22,.06):i==1?vec3(.19,.38,.19):i==2?vec3(.55,.67,.06):vec3(.61,.74,.06);
  if (p == 1) return i==0?vec3(.13):i==1?vec3(.36):i==2?vec3(.62):vec3(.86,.86,.82);
  if (p == 2) return i==0?vec3(.2,.08,0.):i==1?vec3(.55,.25,0.):i==2?vec3(.9,.55,.1):vec3(1.,.85,.5);
  if (p == 3) return i==0?vec3(.02,.15,.2):i==1?vec3(.1,.4,.45):i==2?vec3(.45,.75,.7):vec3(.85,.97,.9);
  if (p == 4) return i==0?vec3(.2,.03,.15):i==1?vec3(.55,.12,.35):i==2?vec3(.9,.45,.6):vec3(1.,.85,.88);
  return i==0?vec3(.05,.1,.25):i==1?vec3(.25,.4,.7):i==2?vec3(.6,.8,1.):vec3(.92,.97,1.);
}
void main(){ float px = u_pixelSize * scaleK() * 0.5 + 1.0; vec2 cell = floor(gl_FragCoord.xy / px); vec2 f = fract(gl_FragCoord.xy / px);
  float l = luma(tex((cell + 0.5)*px/u_resolution)); l = clamp((l - 0.5)*(1.0 + u_contrast) + 0.5 + u_brightness, 0.0, 1.0);
  l = clamp(l + (bayer4(cell) - 0.5) * u_dither * 0.33, 0.0, 0.999);
  int p = int(u_palette + 0.5); vec3 c = gb(p, int(floor(l * 4.0)));
  float g = step(0.12, min(f.x, f.y)) ; c = mix(c, c * 0.82, (1.0 - g) * u_grid);
  c = mix(c, c * 0.92 + gb(p, 0) * 0.08, u_lcdGhost * (0.5 + 0.5*sin(cell.x*0.3)));
  outColor = vec4(c, 1.0); }` });

def({ id: 'scanlines', name: 'Scanlines', cat: 'Retro', desc: 'Display scanlines, optionally scrolling.',
  c: [['strength', 'Intensity', 0, 1, 0.01, 0.6], ['density', 'Spacing', 2, 30, 0.5, 4], ['width', 'Width', 0.5, 12, 0.5, 1.5], ['softness', 'Softness', 0, 1, 0.01, 0.3], ['color', 'Color', '#000000'], ['orientation', 'Direction', ['Horizontal', 'Vertical'], 0], ['brighten', 'Brightness Comp', 0, 1, 0.01, 0.3], ['scroll', 'Scroll', -4, 4, 0.1, 0]],
  motion: { def: 'flow', clock: true },
  fs: `void main(){ vec3 c = tex(v_uv); float k = max(1.0, scaleK()); float x = (u_orientation < 0.5 ? gl_FragCoord.y : gl_FragCoord.x) / k + u_clock * u_scroll * 20.0 + u_time * u_scroll * 6.0;
  float sp = u_density + u_width; float d = mod(x, sp);
  float line = 1.0 - smoothstep(u_width - u_softness*u_width, u_width + u_softness*2.0, d);
  c = mix(c, u_color, line * u_strength) * (1.0 + u_brighten * u_strength * 0.4);
  outColor = vec4(clamp(c,0.,1.), 1.0); }` });

def({ id: 'crt', name: 'CRT', cat: 'Retro', desc: 'Curved CRT with phosphor mask and tracking.',
  c: [['curve', 'Curvature', 0, 0.35, 0.01, 0.12], ['maskType', 'Phosphor Type', ['Aperture Grille', 'Shadow Mask', 'Slot Mask'], 0], ['mask', 'Phosphor Mask', 0, 1, 0.01, 0.35], ['scan', 'Scanlines', 0, 1, 0.01, 0.5], ['scanSpacing', 'Scan Spacing', 2, 12, 0.5, 3], ['glow', 'Bloom', 0, 1, 0.01, 0.25], ['chroma', 'Convergence', 0, 1, 0.01, 0.3], ['vignette', 'Vignette', 0, 1, 0.01, 0.5], ['flicker', 'Flicker', 0, 1, 0.01, 0.1], ['noise', 'Noise', 0, 1, 0.01, 0.08], ['tracking', 'Tracking Bands', 0, 1, 0.01, 0.35], ['trackingPos', 'Band Position', 0, 1, 0.01, 0.3], ['bezel', 'TV Bezel', 0, 1, 0.01, 0], ['bezelColor', 'Bezel Colour', '#1d1d21']],
  fs: `void main(){ vec2 uv = v_uv * 2.0 - 1.0; float bz = u_bezel * 0.12; uv *= 1.0 + bz;
  vec2 off = uv.yx / (1.0 / max(u_curve, 0.0001)) ; uv = uv + uv * off * off * 1.0;
  vec2 tuv = uv * 0.5 + 0.5; float k = max(1.0, scaleK());
  float inside = step(0.0, tuv.x) * step(tuv.x, 1.0) * step(0.0, tuv.y) * step(tuv.y, 1.0);
  float band = exp(-pow((tuv.y - (1.0 - u_trackingPos)) * 18.0, 2.0)) * u_tracking;
  tuv.x += band * 0.02 * sin(tuv.y * 300.0 + u_time * 20.0);
  float cv = u_chroma * 2.5 * k / u_resolution.x;
  vec3 c = vec3(tex(tuv + vec2(cv, 0)).r, tex(tuv).g, tex(tuv - vec2(cv, 0)).b);
  c += discBlur(u_texture, tuv, 5.0*k) * u_glow * 0.5;
  vec2 P = gl_FragCoord.xy / k; int mt = int(u_maskType + 0.5); vec3 m;
  if (mt == 0){ float s = mod(P.x, 3.0); m = vec3(step(s, 1.0), step(1.0, s)*step(s, 2.0), step(2.0, s)); }
  else if (mt == 1){ float s = mod(P.x + mod(floor(P.y/2.0), 2.0)*1.5, 3.0); m = vec3(step(s, 1.0), step(1.0, s)*step(s, 2.0), step(2.0, s)); }
  else { float s = mod(P.x, 3.0); float slot = step(0.5, mod(P.y + floor(P.x/3.0)*2.0, 4.0)); m = vec3(step(s, 1.0), step(1.0, s)*step(s, 2.0), step(2.0, s)) * slot; }
  c *= mix(vec3(1.0), m * 2.2 + 0.15, u_mask * 0.6);
  float sl = 0.5 + 0.5 * cos(P.y * TAU / u_scanSpacing); c *= 1.0 - u_scan * 0.55 * (1.0 - sl);
  c *= 1.0 - u_flicker * 0.08 * (0.5 + 0.5*sin(u_time * 60.0));
  c += (hash(gl_FragCoord.xy + fract(u_time)*31.0) - 0.5) * u_noise * 0.3 + band * 0.15;
  c *= mix(1.0, smoothstep(1.4, 0.4, length(uv)), u_vignette);
  c *= inside;
  if (inside < 0.5) c = u_bezelColor * (0.8 + 0.2 * smoothstep(1.3, 0.9, length(uv)));
  outColor = vec4(clamp(c,0.,1.), 1.0); }` });

def({ id: 'vhs', name: 'VHS', cat: 'Retro', desc: 'Worn VHS tape with tracking and head switching.',
  c: [['bleed', 'Color Bleed', 0, 1, 0.01, 0.5], ['strength', 'Tracking Jitter', 0, 1, 0.01, 0.3], ['noise', 'Static Noise', 0, 1, 0.01, 0.4], ['scan', 'Scanlines', 0, 1, 0.01, 0.3], ['wear', 'Tape Wear', 0, 1, 0.01, 0.2], ['fade', 'Color Fade', 0, 1, 0.01, 0.15], ['headSwitch', 'Head Switching', 0, 1, 0.01, 0.5]],
  fs: `void main(){ vec2 uv = v_uv; vec2 P = gl_FragCoord.xy; float k = max(1.0, scaleK()); float t = u_time;
  float line = floor(P.y / (2.0*k));
  uv.x += (hash(vec2(line, floor(t*15.0))) - 0.5) * u_strength * 0.006;
  float hs = smoothstep(0.06, 0.0, uv.y) * u_headSwitch; uv.x += hs * 0.03 * (hash(vec2(line, floor(t*30.0))) );
  float off = u_bleed * 8.0 * k / u_resolution.x;
  vec3 y = vec3(luma(tex(uv)));
  vec3 ch = (tex(uv - vec2(off, 0)) + tex(uv - vec2(off*2.0, 0))) * 0.5; ch -= luma(ch);
  vec3 c = y + ch * (1.0 - u_fade);
  c = mix(c, c * vec3(1.05, 0.95, 1.1) + 0.03, u_fade);
  c *= 1.0 - u_scan * 0.25 * step(0.5, fract(P.y / (2.0*k)));
  c += (hash(P + fract(t)*77.0) - 0.5) * u_noise * 0.25;
  float wear = step(1.0 - u_wear*0.03, hash(vec2(floor(P.y/k), floor(t*8.0)))) * step(0.3, hash(vec2(floor(P.x/(40.0*k)), line)));
  c = mix(c, vec3(0.9), wear * 0.8);
  outColor = vec4(clamp(c,0.,1.), 1.0); }` });

def({ id: 'anaglyph', name: 'Anaglyph 3D', cat: 'Retro', desc: 'Red/cyan 3D glasses look.',
  c: [['parallax', 'Parallax', 0, 40, 0.5, 9], ['depthFromTone', 'Depth from tone', 0, 1, 0.01, 0.6], ['convergence', 'Convergence', 0, 1, 0.01, 0.5], ['desaturate', 'Desaturate', 0, 1, 0.01, 0.55], ['blend', 'Blend', 0, 1, 0.01, 1]],
  fs: `void main(){ vec3 src = tex(v_uv); float d = mix(1.0, luma(discBlur(u_texture, v_uv, 4.0*scaleK())), u_depthFromTone) - u_convergence;
  vec2 o = vec2(u_parallax * scaleK() * d / u_resolution.x, 0.0);
  vec3 L = saturateC(tex(v_uv + o), 1.0 - u_desaturate), R = saturateC(tex(v_uv - o), 1.0 - u_desaturate);
  vec3 c = vec3(L.r, R.g, R.b);
  outColor = vec4(mix(src, c, u_blend), 1.0); }` });

def({ id: 'split-flap', name: 'Split-Flap', cat: 'Retro', desc: 'Airport split-flap board made of your image.',
  c: [['columns', 'Columns', 6, 80, 1, 16], ['tileHeight', 'Tile height', 0.8, 2.5, 0.01, 1.4], ['gap', 'Gap', 0, 0.3, 0.01, 0.08], ['flipping', 'Flipping tiles', 0, 1, 0.01, 0.25], ['phase', 'Flip phase', 0, 1, 0.01, 0.35], ['shading', 'Shading', 0, 1, 0.01, 0.6], ['board', 'Board colour', '#111113'], ['seed', 'Seed', 0, 100, 1, 9]],
  fs: `void main(){ vec2 P = gl_FragCoord.xy; float w = u_resolution.x / u_columns; float h = w * u_tileHeight; vec2 id = floor(vec2(P.x / w, P.y / h)); vec2 f = fract(vec2(P.x / w, P.y / h));
  vec2 g = vec2(u_gap * 0.5, u_gap * 0.5 / u_tileHeight);
  vec3 c = u_board;
  if (f.x > g.x && f.x < 1.0 - g.x && f.y > g.y && f.y < 1.0 - g.y){
    vec3 t = texPx((id + 0.5) * vec2(w, h));
    bool flipping = hash(id + u_seed) < u_flipping;
    float ph = fract(u_phase + hash(id + u_seed + 3.0) * 0.5 + u_time * 0.0);
    if (flipping){ vec3 nxt = texPx((id + vec2(0.5, 1.5)) * vec2(w, h)); float fy = f.y; float fold = 1.0 - ph*2.0;
      if (fy > 0.5){ t = ph < 0.5 ? t : nxt; float sq = abs(fold); if ((fy - 0.5) > sq*0.5 && ph < 0.5) t = u_board; t *= 0.7 + 0.3*sq; }
      else { t = ph < 0.5 ? t : nxt; } }
    float split = 1.0 - smoothstep(0.0, 0.02, abs(f.y - 0.5));
    t *= 1.0 - u_shading * (0.25 * smoothstep(0.5, 1.0, f.y) + 0.1);
    t = mix(t, u_board * 0.5, split * 0.8);
    c = t * vec3(0.95, 0.95, 0.92);
  }
  outColor = vec4(c, 1.0); }` });

def({ id: 'marquee', name: 'Marquee', cat: 'Retro', desc: 'LED dot-matrix marquee board.',
  c: [['pitch', 'Pitch', 3, 40, 0.5, 9], ['dotSize', 'LED size', 0.3, 1, 0.01, 0.72], ['phosphor', 'Phosphor', '#46d8ff'], ['levels', 'Brightness steps', 2, 32, 1, 10], ['contrast', 'Contrast', 0.5, 3, 0.01, 1.35], ['glow', 'Glow', 0, 2.5, 0.01, 1], ['offLevel', 'Unlit LEDs', 0, 0.3, 0.01, 0.07], ['sourceColor', 'Source colour', 0, 1, 0.01, 0], ['background', 'Panel', '#02050a'], ['blend', 'Blend', 0, 1, 0.01, 1]],
  fs: `void main(){ vec3 src = tex(v_uv); float s = u_pitch * scaleK(); vec2 id = floor(gl_FragCoord.xy / s); vec2 f = fract(gl_FragCoord.xy / s) - 0.5;
  vec3 c = texPx((id + 0.5) * s); float l = clamp((luma(c) - 0.5) * u_contrast + 0.5, 0.0, 1.0); l = floor(l * u_levels) / (u_levels - 1.0);
  vec3 col = mix(u_phosphor, clamp(c * 1.4, 0.0, 1.0), u_sourceColor);
  float d = length(f); float led = 1.0 - smoothstep(u_dotSize*0.5 - 0.06, u_dotSize*0.5, d);
  float on = max(l, u_offLevel);
  vec3 r = u_background + col * led * on + col * exp(-d*d*10.0) * l * u_glow * 0.35;
  outColor = vec4(mix(src, clamp(r,0.,1.), u_blend), 1.0); }` });
