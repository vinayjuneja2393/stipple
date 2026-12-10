// ---------- GLITCH ----------
def({ id: 'pixel-sort', name: 'Pixel Sort', cat: 'Glitch', desc: 'Sorted pixel runs streaking through bands.',
  c: [['span', 'Run length', 2, 64, 1, 40], ['threshold', 'Band start', 0, 1, 0.01, 0.28], ['width', 'Band width', 0.02, 1, 0.01, 0.5], ['direction', 'Direction', ['Vertical', 'Horizontal'], 0], ['key', 'Sort by', ['Luminance', 'Hue', 'Saturation'], 0], ['reverse', 'Reverse', 0, 1, 1, 0], ['blend', 'Blend', 0, 1, 0.01, 1]],
  passes: [
`void main(){ outColor = vec4(tex(v_uv), 1.0); }`,
`float keyOf(vec3 c){ int k = int(u_key + 0.5); vec3 h = rgb2hsv(c); return k == 0 ? luma(c) : k == 1 ? h.x : h.y; }
bool inBand(vec3 c){ float l = luma(c); return l >= u_threshold && l <= u_threshold + u_width; }
void main(){ vec3 src = texIn(v_uv); vec2 dir = u_direction < 0.5 ? vec2(0.0, 1.0) : vec2(1.0, 0.0);
  float stepPx = max(1.0, u_span * scaleK() * 0.25); vec2 st = dir * stepPx / u_resolution;
  if (!inBand(src)){ outColor = vec4(src, 1.0); return; }
  // find run extent (max 32 steps each way)
  float back = 0.0, fwd = 0.0;
  for (int i = 1; i <= 32; i++){ if (!inBand(texIn(v_uv - st*float(i)))) break; back = float(i); }
  for (int i = 1; i <= 32; i++){ if (!inBand(texIn(v_uv + st*float(i)))) break; fwd = float(i); }
  float len = back + fwd + 1.0; float pos = back / max(len - 1.0, 1.0);
  // gather 16 samples along the run and sort them by key
  vec3 cs[16]; float ks[16];
  for (int i = 0; i < 16; i++){ float t = float(i) / 15.0; vec3 c = texIn(v_uv + st * (t * (len - 1.0) - back)); cs[i] = c; ks[i] = keyOf(c); }
  for (int i = 0; i < 15; i++) for (int j = 0; j < 15; j++){ if (j >= 15 - i) break; bool sw = u_reverse > 0.5 ? ks[j] < ks[j+1] : ks[j] > ks[j+1]; if (sw){ float tk = ks[j]; ks[j] = ks[j+1]; ks[j+1] = tk; vec3 tc = cs[j]; cs[j] = cs[j+1]; cs[j+1] = tc; } }
  float fi = pos * 15.0; int i0 = int(floor(fi)); vec3 c = cs[0];
  for (int i = 0; i < 15; i++){ if (i == i0) c = mix(cs[i], cs[i+1], fract(fi)); }
  if (i0 >= 15) c = cs[15];
  outColor = vec4(mix(src, c, u_blend), 1.0); }`] });

def({ id: 'jpeg-corrupt', name: 'JPEG Corrupt', cat: 'Glitch', desc: 'Broken JPEG blocks, bleed and ringing.',
  c: [['blockSize', 'Block Size', 4, 100, 1, 16], ['corruption', 'Corruption', 0, 1, 0.01, 0.45], ['colorBleed', 'Color Bleed', 0, 1, 0.01, 0.45], ['ringing', 'Ringing', 0, 1, 0.01, 0.4], ['glitch', 'Glitch Blocks', 0, 1, 0.01, 0.25], ['seed', 'Seed', 0, 99, 1, 7], ['blend', 'Blend', 0, 1, 0.01, 1]],
  fs: `void main(){ vec3 src = tex(v_uv); vec2 P = gl_FragCoord.xy; float b = u_blockSize * scaleK(); vec2 id = floor(P / b); vec2 f = fract(P / b); float sd = u_seed * 1.3;
  vec3 avg = texPx((id + 0.5) * b);
  // 8x8-ish DCT look: keep low frequencies via blocky gradient between block corners
  vec3 c00 = texPx(id * b + 1.0), c10 = texPx((id + vec2(1,0)) * b - vec2(1,-1)), c01 = texPx((id + vec2(0,1)) * b - vec2(-1,1)), c11 = texPx((id + 1.0) * b - 1.0);
  vec3 low = mix(mix(c00, c10, f.x), mix(c01, c11, f.x), f.y);
  vec3 c = mix(src, mix(avg, low, 0.6), u_corruption * 0.9);
  vec3 ycc = vec3(luma(src), 0.0, 0.0);
  vec3 chroma = avg - luma(avg);
  c = mix(c, luma(c) + chroma, u_colorBleed);
  c += (src - discBlur(u_texture, v_uv, b*0.3)) * u_ringing * 1.5 * sin(f.x * PI * 4.0) * sin(f.y * PI * 4.0);
  float g = step(1.0 - u_glitch * 0.4, hash(id + sd));
  if (g > 0.5){ vec2 o = (hash2(id + sd + 3.0) - 0.5) * 12.0; c = texPx((id + o + f) * b); c = hash(id + sd + 9.0) > 0.5 ? c.brg : c * vec3(1.2, 0.8, 1.1); }
  if (step(1.0 - u_glitch * 0.15, hash(vec2(id.y, sd))) > 0.5) c = texPx(vec2(P.x + b * 6.0 * (hash(vec2(id.y, sd + 1.0)) - 0.5) * 8.0, P.y));
  outColor = vec4(mix(src, clamp(c,0.,1.), u_blend), 1.0); }` });

def({ id: 'rgb-glitch', name: 'RGB Glitch', cat: 'Glitch', desc: 'Tearing bands, RGB split and streaks.',
  c: [['tear', 'Tear Amount', 0, 1, 0.01, 0.4], ['density', 'Band Density', 0, 1, 0.01, 0.45], ['bandHeight', 'Band Height', 1, 40, 1, 6], ['channelSplit', 'RGB Split', 0, 20, 1, 4], ['scanlines', 'Scanlines', 0, 1, 0.01, 0.3], ['streaks', 'Light Streaks', 0, 1, 0.01, 0.4], ['seed', 'Seed', 0, 99, 1, 12], ['blend', 'Blend', 0, 1, 0.01, 1]],
  motion: { def: 'pulse', swell: [['tear', 0.35]] },
  fs: `void main(){ vec3 src = tex(v_uv); vec2 P = gl_FragCoord.xy; float k = scaleK(); float sd = u_seed + floor(u_clock * 8.0);
  float bh = u_bandHeight * k * 2.0; float band = floor(P.y / bh);
  float on = step(1.0 - u_density * 0.6, hash(vec2(band, sd)));
  float shift = (hash(vec2(band, sd + 3.0)) - 0.5) * u_tear * 0.25 * on;
  vec2 uv = v_uv + vec2(shift, 0.0);
  float sp = u_channelSplit * k / u_resolution.x * (1.0 + on * 2.0);
  vec3 c = vec3(tex(uv + vec2(sp, 0)).r, tex(uv).g, tex(uv - vec2(sp, 0)).b);
  c *= 1.0 - u_scanlines * 0.35 * step(0.5, fract(P.y / max(2.0, 2.0*k)));
  float streak = on * step(0.7, hash(vec2(band, sd + 7.0))) * smoothstep(0.6, 1.0, luma(c));
  c += vec3(0.8, 0.9, 1.0) * streak * u_streaks * 0.6;
  outColor = vec4(mix(src, clamp(c,0.,1.), u_blend), 1.0); }` });

def({ id: 'chromatic', name: 'Chromatic Shift', cat: 'Glitch', desc: 'Chromatic aberration in several styles.',
  c: [['amount', 'Amount', 0, 60, 0.1, 11], ['style', 'Style', ['Radial', 'Horizontal', 'Diagonal', 'RGB Split', 'Custom Angle'], 0], ['angle', 'Angle', 0, 360, 1, 0], ['rOffset', 'R Offset', -1, 1, 0.01, 1], ['bOffset', 'B Offset', -1, 1, 0.01, -1], ['blur', 'Fringe Blur', 0, 1, 0.01, 0], ['falloff', 'Edge Falloff', 0, 1, 0.01, 0.5], ['centerX', 'Center X', 0, 1, 0.01, 0.5], ['centerY', 'Center Y', 0, 1, 0.01, 0.5]], handles: [['centerX', 'centerY', 'Center']],
  fs: `void main(){ vec2 C = vec2(u_centerX, 1.0 - u_centerY); int s = int(u_style + 0.5); vec2 d;
  vec2 p = (v_uv - C) * aspectVec(); float r = length(p);
  if (s == 0) d = normalize(p + 1e-5) * mix(1.0, r * 2.0, u_falloff); else if (s == 1) d = vec2(1, 0); else if (s == 2) d = vec2(0.7071); else if (s == 3) d = vec2(1, 0.3); else d = vec2(cos(radians(u_angle)), sin(radians(u_angle)));
  d *= u_amount * scaleK() / u_resolution;
  vec3 c; float bl = u_blur * u_amount * 0.3 * scaleK();
  if (bl > 0.5){ c = vec3(discBlur(u_texture, v_uv + d*u_rOffset, bl).r, tex(v_uv).g, discBlur(u_texture, v_uv + d*u_bOffset, bl).b); }
  else c = vec3(tex(v_uv + d * u_rOffset).r, tex(v_uv).g, tex(v_uv + d * u_bOffset).b);
  outColor = vec4(c, 1.0); }` });

def({ id: 'blob-tracker', name: 'Blob Tracker', cat: 'Glitch', desc: 'Computer-vision tracking boxes on bright blobs.',
  c: [['mode', 'Mode', ['Classic', 'Synapse', 'Tracker', 'Label Grid', 'Mesh', 'Neural', 'AE Track', 'Network', 'Radar'], 0], ['fill', 'Threshold', 0, 1, 0.01, 0.5], ['density', 'Objects', 1, 10, 1, 5], ['size', 'Backdrop Size', 1, 100, 1, 10], ['exposure', 'Exposure', 0, 2, 0.01, 1], ['scatter', 'Scatter', 0, 1, 0.01, 0], ['background', 'Background', ['Grid', 'Halftone', 'Plus grid'], 0], ['backgroundOpacity', 'Background opacity', 0, 100, 1, 12], ['imageOpacity', 'Image opacity', 0, 1, 0.01, 1], ['connectors', 'Connectors', 0, 100, 1, 50], ['lineWeight', 'Line weight', 5, 40, 1, 15], ['pointSize', 'Point size', 2, 20, 1, 6], ['blend', 'Blend', 0, 1, 0.01, 1]],
  glyphs: () => ({ chars: ' 0123456789.:#ABCDEFGHIJKLMNOPQRSTUVWXYZ', font: null }),
  fs: `
float txt(vec2 P, vec2 at, float sz, float idx){ vec2 q = (P - at) / sz; if (q.x < 0.0 || q.y < 0.0 || q.x > 1.0 || q.y > 1.0) return 0.0; return glyphSample(idx, vec2(q.x, 1.0 - q.y)); }
void main(){ vec3 src = tex(v_uv); vec2 P = gl_FragCoord.xy; float k = scaleK();
  vec3 base = src * u_imageOpacity * u_exposure;
  // backdrop pattern
  float bs = mix(10.0, 60.0, u_size/100.0) * k; vec2 bf = fract(P / bs) - 0.5; int bm = int(u_background + 0.5); float pat;
  if (bm == 0) pat = 1.0 - smoothstep(0.0, 1.2/bs, min(abs(bf.x), abs(bf.y)));
  else if (bm == 1) pat = 1.0 - smoothstep(0.1, 0.14, length(bf));
  else pat = (1.0 - smoothstep(0.0, 1.2/bs, min(abs(bf.x), abs(bf.y)))) * step(max(abs(bf.x), abs(bf.y)), 0.15);
  vec3 col = base + pat * u_backgroundOpacity / 100.0;
  // coarse grid of candidate blobs
  float gx = 4.0 + u_density * 2.0; vec2 grid = vec2(gx, floor(gx / aspectVec().x + 0.5));
  vec2 cellSz = u_resolution / grid;
  float lw = u_lineWeight * 0.1 * k; int mode = int(u_mode + 0.5);
  vec3 ink = vec3(1.0); float m = 0.0; float reveal = 0.0;
  vec2 centers[96]; float alive[96]; int n = 0;
  for (int j = 0; j < 8; j++) for (int i = 0; i < 12; i++){
    if (float(i) >= grid.x || float(j) >= grid.y) continue;
    vec2 id = vec2(i, j);
    vec2 c = (id + 0.5 + (hash2(id) - 0.5) * (0.4 + u_scatter)) * cellSz;
    float l = luma(texPx(c)) * u_exposure;
    float on = step(u_fill, l) * step(0.25, hash(id + 3.0));
    if (n < 96){ centers[n] = c; alive[n] = on; n++; }
    if (on < 0.5) continue;
    vec2 half_ = cellSz * (0.18 + 0.3 * l * hash(id + 7.0));
    vec2 d = abs(P - c) - half_;
    float box = max(d.x, d.y);
    if (mode == 0 || mode == 3 || mode == 6){ m = max(m, 1.0 - smoothstep(lw*0.5, lw*0.5 + 1.0, abs(box))); if (box < 0.0) reveal = 1.0; }
    else if (mode == 2){ vec2 q = abs(P - c); float corner = step(half_.x*0.55, q.x) + step(half_.y*0.55, q.y); m = max(m, (1.0 - smoothstep(lw*0.5, lw*0.5 + 1.0, abs(box))) * step(1.5, corner)); m = max(m, 1.0 - smoothstep(lw*0.4, lw*0.4+1.0, min(abs(P.x - c.x) + step(6.0*k, abs(P.y - c.y))*99.0, abs(P.y - c.y) + step(6.0*k, abs(P.x - c.x))*99.0))); }
    else if (mode == 8){ float r = length(P - c); m = max(m, 1.0 - smoothstep(lw*0.5, lw*0.5+1.0, abs(r - half_.x))); m = max(m, (1.0 - smoothstep(lw*0.5, lw*0.5+1.0, abs(r - half_.x*0.5))) * 0.5); }
    m = max(m, 1.0 - smoothstep(u_pointSize*0.5*k, u_pointSize*0.5*k + 1.0, length(P - c)));
    // label: index number
    if (mode == 0 || mode == 3 || mode == 6){ float lab = txt(P, c + vec2(-half_.x, half_.y + 2.0*k), 9.0*k, 1.0 + mod(float(i + j*3), 10.0)); lab = max(lab, txt(P, c + vec2(-half_.x + 9.0*k, half_.y + 2.0*k), 9.0*k, 1.0 + mod(float(j*7 + i), 10.0))); m = max(m, lab); }
  }
  // connectors between live blobs
  float conn = 0.0; int maxLinks = int(u_connectors / 100.0 * 3.0 + 0.5);
  for (int a = 0; a < 96; a++){ if (a >= n) break; if (alive[a] < 0.5) continue;
    int links = 0;
    for (int b = 0; b < 96; b++){ if (b >= n || links >= maxLinks) break; if (b == a || alive[b] < 0.5) continue; if (length(centers[a] - centers[b]) > max(cellSz.x, cellSz.y) * 2.6) continue; if (mode != 4 && mode != 7 && hash(vec2(a, b)) > 0.35) continue;
      float d = sdSeg(P, centers[a], centers[b]);
      float curve = mode == 1 || mode == 5 ? 0.0 : 0.0;
      conn = max(conn, 1.0 - smoothstep(lw*0.3, lw*0.3 + 1.0, d)); links++; } }
  m = max(m, conn * (mode == 5 ? 0.6 : 0.8));
  vec3 lineC = mode == 5 ? vec3(0.4, 0.9, 1.0) : mode == 1 ? vec3(1.0, 0.85, 0.4) : vec3(1.0);
  col = mix(col, mix(col, src, 1.0), reveal * (1.0 - u_imageOpacity));
  col = mix(col, lineC, m);
  outColor = vec4(mix(src, clamp(col,0.,1.), u_blend), 1.0); }` });

def({ id: 'datamosh', name: 'Data Mosh', cat: 'Glitch', desc: 'Compression motion-vector glitches.',
  c: [['mode', 'Mode', ['Scatter', 'Flow', 'Melt', 'Smear'], 0], ['blockSize', 'Block Size', 8, 48, 1, 16], ['intensity', 'Intensity', 0, 1, 0.01, 0.5], ['drift', 'Drift', 0, 1, 0.01, 0.4], ['direction', 'Direction', 0, 360, 1, 0], ['smear', 'Smear', 0, 1, 0.01, 0], ['seed', 'Seed', 0, 99, 1, 42], ['blend', 'Blend', 0, 1, 0.01, 1]],
  fs: `void main(){ vec3 src = tex(v_uv); vec2 P = gl_FragCoord.xy; float b = u_blockSize * scaleK(); vec2 id = floor(P / b); float sd = u_seed;
  int m = int(u_mode + 0.5); vec2 dir = vec2(cos(radians(u_direction)), sin(radians(u_direction)));
  float on = step(1.0 - u_intensity, hash(id + sd));
  vec2 mv;
  if (m == 0) mv = (hash2(id + sd + 1.0) - 0.5) * 2.0;
  else if (m == 1) mv = vec2(vnoise(id * 0.3 + sd) - 0.5, vnoise(id * 0.3 + sd + 9.0) - 0.5) * 3.0 + dir;
  else if (m == 2) mv = vec2(0.0, -1.0) * (0.5 + hash(vec2(id.x, sd)));
  else mv = dir * (1.0 + hash(vec2(id.y, sd)) * 2.0);
  vec2 off = mv * b * (1.0 + u_drift * 6.0) * on;
  vec3 c = texPx(P - off);
  if (u_smear > 0.0 && on > 0.5){ vec3 acc = c; for (int i = 1; i < 8; i++) acc += texPx(P - off * (1.0 - float(i)/8.0)); c = mix(c, acc / 8.0, u_smear); }
  vec2 f = fract(P / b); c *= 1.0 - on * 0.08 * step(0.92, max(f.x, f.y));
  outColor = vec4(mix(src, c, u_blend), 1.0); }` });

def({ id: 'pixel-stretch', name: 'Pixel Stretch', cat: 'Glitch', desc: 'Pixels stretch out from a line.',
  c: [['amount', 'Amount', 0, 1, 0.01, 0.8], ['span', 'Range', 0.05, 1, 0.01, 0.6], ['direction', 'Direction', ['Vertical', 'Horizontal'], 0]],
  fs: `void main(){ vec2 uv = v_uv; bool v = u_direction < 0.5; float x = v ? uv.y : uv.x; float o = v ? uv.x : uv.y;
  float start = 1.0 - u_span; float th = start + (hash(vec2(floor(o * u_resolution.x / (4.0*scaleK())), 3.0)) - 0.5) * 0.15 * u_amount;
  float sx = x > th ? mix(x, th, u_amount) : x;
  vec2 s = v ? vec2(uv.x, sx) : vec2(sx, uv.y);
  outColor = vec4(tex(s), 1.0); }` });

def({ id: 'pixel-drift', name: 'Pixel Drift', cat: 'Glitch', desc: 'Bright pixels drift away like sand.',
  c: [['amount', 'Amount', 0, 1, 0.01, 0.6], ['direction', 'Direction', ['Down', 'Up', 'Left', 'Right', 'Radial'], 0], ['lumMix', 'Luma Influence', 0, 1, 0.01, 0.7], ['blend', 'Blend', 0, 1, 0.01, 1]],
  motion: { def: 'breathe', swell: [['amount', 0.3]], flow: [['amount', 0.2], ['lumMix', 0.25]] },
  fs: `void main(){ vec3 src = tex(v_uv); int d = int(u_direction + 0.5); vec2 dir = d == 0 ? vec2(0, -1) : d == 1 ? vec2(0, 1) : d == 2 ? vec2(-1, 0) : d == 3 ? vec2(1, 0) : normalize(v_uv - 0.5 + 1e-5);
  vec3 c = src; float col = floor(gl_FragCoord.x / max(1.0, scaleK())); float rnd = hash(vec2(col, floor(gl_FragCoord.y / max(1.0, scaleK()) / 3.0)));
  for (int i = 1; i <= 24; i++){ vec2 s = v_uv - dir * float(i) * u_amount * 0.012; vec3 sc = tex(s); float l = luma(sc); float reach = mix(1.0, l, u_lumMix) * 24.0 * mix(0.6, 1.0, rnd); if (float(i) < reach && l > luma(c)) c = sc; }
  outColor = vec4(mix(src, c, u_blend), 1.0); }` });

def({ id: 'echo', name: 'Echo', cat: 'Glitch', desc: 'Feedback echoes that trail and drift (great on video).',
  c: [['copies', 'Echoes', 0, 8, 1, 4], ['spacing', 'Spacing', 0, 0.15, 0.001, 0.05], ['decay', 'Persistence', 0, 0.98, 0.01, 0.72], ['mode', 'Mode', ['Trail', 'Additive', 'Tunnel'], 0], ['drift', 'Drift', 0, 12, 0.1, 1.2], ['driftAngle', 'Direction', 0, 6.283, 0.01, 0.6], ['zoom', 'Zoom', -0.03, 0.03, 0.001, 0.004], ['tint', 'Echo tint', '#7fd8ff'], ['tintAmount', 'Tint amount', 0, 1, 0.01, 0.4]],
  history: true, motion: { def: 'flow', swell: [['drift', 0.2]], flow: [['driftAngle', 0.5, 12]] },
  fs: `void main(){ vec3 cur = tex(v_uv); int m = int(u_mode + 0.5);
  vec2 dir = vec2(cos(u_driftAngle), sin(u_driftAngle));
  // static echoes (work on stills)
  vec3 acc = cur; float w = 1.0;
  for (int i = 1; i <= 8; i++){ if (float(i) > u_copies) break; w *= u_decay;
    vec2 o = dir * u_spacing * float(i); vec2 uv = m == 2 ? 0.5 + (v_uv - 0.5) * (1.0 + u_spacing * float(i) * 2.0) : v_uv - o;
    vec3 e = mix(tex(uv), tex(uv) * u_tint * 1.3, u_tintAmount);
    acc = m == 1 ? acc + e * w * 0.5 : max(acc, e * w); }
  // live feedback from the previous frame
  vec2 huv = 0.5 + (v_uv - 0.5) * (1.0 - u_zoom) - dir * u_drift * 0.0008 * u_dt;
  vec3 hist = texture(u_history, huv).rgb * u_decay * u_historyReady;
  hist = mix(hist, hist * u_tint * 1.2, u_tintAmount * 0.3);
  vec3 c = m == 1 ? acc + hist * 0.5 : max(acc, hist);
  outColor = vec4(clamp(c,0.,1.), 1.0); }` });

def({ id: 'slit-scan', name: 'Slit Scan', cat: 'Glitch', desc: 'Time-smeared slit-scan (best on video).',
  c: [['axis', 'Scan axis', ['Left to right', 'Right to left', 'Top to bottom', 'Bottom to top', 'Ripple'], 0], ['speed', 'Scan speed', 0.25, 6, 0.05, 1], ['feed', 'Live slice width', 0.02, 1, 0.01, 0.5], ['bend', 'Slice bend', -1, 1, 0.01, 0], ['freeze', 'Hold', 0, 1, 0.01, 0], ['rings', 'Ripple rings', 0, 1, 0.01, 0.5], ['fringe', 'Time fringe', 0, 1, 0.01, 0.3], ['centerX', 'Ripple X', 0, 1, 0.01, 0.5], ['centerY', 'Ripple Y', 0, 1, 0.01, 0.5]],
  history: true, motion: { def: 'flow', swell: [['feed', 0.25]], flow: [['bend', 0.4]] },
  fs: `void main(){ vec3 cur = tex(v_uv); int a = int(u_axis + 0.5);
  float coord = a == 0 ? v_uv.x : a == 1 ? 1.0 - v_uv.x : a == 2 ? 1.0 - v_uv.y : a == 3 ? v_uv.y : length((v_uv - vec2(u_centerX, 1.0 - u_centerY)) * aspectVec()) * (1.0 + u_rings*4.0);
  coord += u_bend * (a < 2 ? (v_uv.y - 0.5) : (v_uv.x - 0.5));
  float live = step(coord, u_feed);
  vec2 sh = a == 0 ? vec2(-1, 0) : a == 1 ? vec2(1, 0) : a == 2 ? vec2(0, 1) : a == 3 ? vec2(0, -1) : normalize(v_uv - vec2(u_centerX, 1.0 - u_centerY) + 1e-5) * -1.0;
  vec2 huv = v_uv + sh * u_speed * u_dt / u_resolution * scaleK() * (1.0 - u_freeze);
  vec3 hist = u_historyReady > 0.5 ? texture(u_history, huv).rgb : cur;
  vec3 timeC = vec3(texture(u_history, huv + sh*u_fringe*0.004).r, hist.g, texture(u_history, huv - sh*u_fringe*0.004).b);
  if (u_historyReady < 0.5) timeC = cur;
  // on stills, fake the smear by stretching from the slice edge
  vec2 edgeUV = v_uv - sh * max(coord - u_feed, 0.0) * 0.6;
  vec3 still = tex(edgeUV);
  vec3 old = mix(still, timeC, u_historyReady * 0.85);
  outColor = vec4(mix(old, cur, live), 1.0); }` });

def({ id: 'lens-chroma', name: 'Lens Fringing', cat: 'Glitch', desc: 'Lateral chromatic aberration and purple fringing.',
  c: [['dispersion', 'Dispersion', 0, 1.5, 0.01, 0.55], ['falloff', 'Edge falloff', 1, 4, 0.05, 2.2], ['fringe', 'Purple fringing', 0, 1, 0.01, 0.5], ['fringeColor', 'Fringe colour', '#8a5cff'], ['centerX', 'Center X', 0, 1, 0.01, 0.5], ['centerY', 'Center Y', 0, 1, 0.01, 0.5], ['blend', 'Blend', 0, 1, 0.01, 1]], handles: [['centerX', 'centerY', 'Center']],
  fs: `void main(){ vec3 src = tex(v_uv); vec2 C = vec2(u_centerX, 1.0 - u_centerY); vec2 p = v_uv - C; float r = length(p * aspectVec());
  float k = pow(r * 1.4, u_falloff) * u_dispersion * 0.03;
  vec3 c = vec3(tex(C + p * (1.0 + k)).r, tex(C + p).g, tex(C + p * (1.0 - k)).b);
  float e = length(sobel(u_texture, v_uv, 1.5*scaleK())); float hi = smoothstep(0.6, 0.95, luma(discBlur(u_texture, v_uv, 3.0*scaleK())));
  c = mix(c, c + u_fringeColor * 0.6, smoothstep(0.1, 0.4, e) * hi * u_fringe * min(1.0, r * 2.0));
  outColor = vec4(mix(src, clamp(c,0.,1.), u_blend), 1.0); }` });

def({ id: 'shatter', name: 'Shatter', cat: 'Glitch', desc: 'The image cracks into flying glass shards.',
  c: [['centerX', 'Center X', 0, 1, 0.01, 0.5], ['centerY', 'Center Y', 0, 1, 0.01, 0.5], ['shards', 'Shards', 6, 48, 1, 22], ['burst', 'Burst', 0, 1, 0.01, 0.45], ['crack', 'Crack width', 0, 1, 0.01, 0.3], ['edges', 'Edge glint', 0, 1, 0.01, 0.6], ['facets', 'Facet shading', 0, 1, 0.01, 0.5], ['crackColor', 'Crack colour', '#060607'], ['seed', 'Seed', 0, 100, 1, 4]], handles: [['centerX', 'centerY', 'Impact']],
  motion: { def: 'pulse', swell: [['burst', 0.3]], flow: [['burst', 0.2]] },
  fs: `void main(){ vec2 C = vec2(u_centerX, 1.0 - u_centerY); vec2 a = aspectVec(); vec2 p = (v_uv - C) * a;
  float r = length(p); float th = atan(p.y, p.x);
  // radial-ish voronoi in (angle, log radius) space
  vec2 q = vec2(th / TAU * u_shards * 0.6, log(r + 0.05) * u_shards * 0.18) + u_seed;
  vec4 v = voronoi(q, 0.9); vec2 cen = voronoiCenter(q, 0.9);
  float id = hash(cen);
  vec2 push = normalize(p + 1e-5) * u_burst * 0.08 * (0.4 + id) * smoothstep(0.0, 0.6, r + 0.1);
  float spin = (id - 0.5) * u_burst * 0.5;
  vec2 sp = rot(spin) * (p - push);
  vec3 c = tex(C + sp / a);
  c *= 1.0 + (id - 0.5) * u_facets * 0.5;
  float crackW = 0.015 + u_crack * 0.06;
  float edge = 1.0 - smoothstep(0.0, crackW, v.z);
  c = mix(c, u_crackColor, edge * smoothstep(0.0, 0.05, u_burst + 0.02));
  c += vec3(1.0) * exp(-v.z * 60.0) * u_edges * 0.5 * (1.0 - edge);
  outColor = vec4(clamp(c,0.,1.), 1.0); }` });

def({ id: 'smear', name: 'Smear', cat: 'Glitch', desc: 'Directional lane smears with RGB fringe.',
  c: [['length', 'Length', 0, 1, 0.01, 0.25], ['angle', 'Direction', 0, 360, 1, 0], ['lanes', 'Lane size', 0.2, 3, 0.01, 1], ['variance', 'Lane variance', 0, 1, 0.01, 0.7], ['fringe', 'RGB fringe', 0, 1, 0.01, 0.5], ['seed', 'Seed', 0, 100, 1, 2]],
  motion: { def: 'flow', swell: [['length', 0.2]], flow: [['angle', 0.1], ['seed', 0.05]] },
  fs: `void main(){ vec2 dir = vec2(cos(radians(u_angle)), sin(radians(u_angle))); vec2 perp = vec2(-dir.y, dir.x);
  float lane = floor(dot(gl_FragCoord.xy, perp) / (u_lanes * 12.0 * scaleK()));
  float len = u_length * 0.3 * mix(1.0, hash(vec2(lane, u_seed)), u_variance);
  vec3 acc = vec3(0); float ws = 0.0;
  for (int i = 0; i < 24; i++){ float t = float(i) / 23.0; float w = 1.0 - t*0.6; vec2 o = dir * t * len / aspectVec();
    acc += vec3(tex(v_uv - o * (1.0 + u_fringe*0.15)).r, tex(v_uv - o).g, tex(v_uv - o * (1.0 - u_fringe*0.15)).b) * w; ws += w; }
  outColor = vec4(acc / ws, 1.0); }` });
