// Procedural backgrounds: infinite seeded images, some animated (used like video).
const BG_KINDS = [
  { id: 'mesh', name: 'Mesh', k: 0 }, { id: 'orbs', name: 'Orbs', k: 1 }, { id: 'chroma', name: 'Chroma', k: 2, anim: true }, { id: 'bloom', name: 'Bloom', k: 3 },
  { id: 'ribbons', name: 'Ribbons', k: 4, anim: true }, { id: 'grain', name: 'Grain', k: 5 }, { id: 'opart', name: 'Op Art', k: 6, anim: true }, { id: 'land', name: 'Landscape', k: 7 },
  { id: 'marble', name: 'Marble', k: 8, anim: true }, { id: 'aurora', name: 'Night Sky', k: 9, anim: true }, { id: 'liquid', name: 'Liquid', k: 10, anim: true }, { id: 'bauhaus', name: 'Bauhaus', k: 11 },
];
const BG_PALETTES = [
  ['#0b1d51', '#725cff', '#ff7ad9', '#ffd1a1', '#fff4e6'], ['#04151f', '#0f6a6e', '#29c7ac', '#c6f432', '#f2ffe0'], ['#1a0b2e', '#ff3d7f', '#ff9a3c', '#ffd23f', '#fff7e0'],
  ['#020b1a', '#1f4ed8', '#3fa9f5', '#9be7ff', '#ffffff'], ['#1b1035', '#7b2d6b', '#e3644f', '#ffd9a0', '#fff1dc'], ['#0e0e10', '#3a3a44', '#9a9aa5', '#e0e0e6', '#ffffff'],
  ['#2b0f0f', '#b3122a', '#ff5a3c', '#ffb36b', '#ffe8c7'], ['#06281f', '#0b6b4f', '#5bd19a', '#f6e27f', '#fdfbe9'], ['#16002b', '#4c00ff', '#00e1ff', '#ff00c8', '#ffffff'],
  ['#2d1b0b', '#8c5a2b', '#d9a35b', '#f2dfb4', '#fbf6ea'], ['#0a0a23', '#ff4f00', '#ffcc00', '#00b4d8', '#f1faee'], ['#001219', '#005f73', '#ee9b00', '#ca6702', '#e9d8a6'],
];
const GEN_FS = `uniform float u_kind; uniform float u_seed; uniform vec3 u_c0; uniform vec3 u_c1; uniform vec3 u_c2; uniform vec3 u_c3; uniform vec3 u_c4;
vec3 pal(float t){ return ramp5(clamp(t,0.,1.), u_c0, u_c1, u_c2, u_c3, u_c4); }
vec2 h2s(float i){ return hash2(vec2(i, u_seed)); }
void main(){
  vec2 uv = v_uv; vec2 a = aspectVec(); vec2 p = (uv - 0.5) * a; float t = u_time * 0.25; int k = int(u_kind + 0.5); vec3 c;
  if (k == 0){ c = vec3(0); float ws = 0.0; for (int i = 0; i < 5; i++){ vec2 o = (h2s(float(i)) - 0.5) * a * 1.1 + 0.08*vec2(sin(t + float(i)), cos(t*0.8 + float(i)*2.0)); float w = exp(-dot(p - o, p - o) * 3.5); c += pal(float(i)/4.0) * w; ws += w; } c /= ws + 0.05; c += (hash(gl_FragCoord.xy) - 0.5) * 0.03; }
  else if (k == 1){ c = mix(pal(0.05), pal(0.35), uv.y); for (int i = 0; i < 7; i++){ vec2 o = (h2s(float(i)) - 0.5) * a; float r = 0.08 + 0.18 * hash(vec2(float(i), u_seed + 3.0)); float d = length(p - o); if (d < r){ vec2 n = (p - o)/r; float z = sqrt(1.0 - dot(n,n)); vec3 nn = vec3(n, z); float dif = clamp(dot(nn, normalize(vec3(-0.5, 0.6, 0.7))), 0.0, 1.0); vec3 base = pal(0.45 + hash(vec2(float(i), u_seed))*0.55); c = base * (0.25 + 0.85*dif) + pow(max(0.0, dot(reflect(-normalize(vec3(-0.5,0.6,0.7)), nn), vec3(0,0,1))), 30.0) * 0.8; } } }
  else if (k == 2){ float f = fbm(p * 2.0 + vec2(t, -t*0.7) + u_seed); float b = sin((p.y + f * 0.9) * 9.0 + p.x * 3.0) * 0.5 + 0.5; c = mix(pal(0.1), pal(0.9), b); c += rainbow(b + f) * 0.18; c = mix(c, vec3(1.0), pow(b, 18.0) * 0.6); }
  else if (k == 3){ c = mix(pal(0.15), pal(0.0), length(p)); float r = length(p - vec2(0.0, -0.05)); float ang = atan(p.y + 0.05, p.x); for (int i = 0; i < 3; i++){ float fi = float(i); float n = 5.0 + fi * 2.0 + floor(hash(vec2(u_seed, fi))*3.0); float pr = (0.42 - fi*0.12) * (0.75 + 0.25*pow(abs(cos(ang * n * 0.5 + fi + t*0.3)), 0.6)); if (r < pr){ float sh = r / pr; c = pal(0.5 + fi * 0.2) * (0.55 + 0.55 * (1.0 - sh)) * (0.8 + 0.2*cos(ang*n*0.5 + fi)); } } c = mix(c, pal(1.0), smoothstep(0.06, 0.0, r) * 0.9); }
  else if (k == 4){ c = pal(0.05); for (int i = 0; i < 6; i++){ float fi = float(i); float y = (fi - 2.5) * 0.12 + 0.12*sin(p.x * (2.0 + fi*0.3) + t + fi + u_seed) + 0.05*sin(p.x*5.0 - t*1.3); float d = abs(p.y - y); float w = 0.045 + 0.02*sin(p.x*3.0 + fi); if (d < w){ float s = d / w; c = pal(0.25 + fi * 0.13) * (0.6 + 0.6*(1.0 - s*s)) + pow(1.0 - s, 8.0) * 0.25; } } }
  else if (k == 5){ float g = uv.y + 0.25 * fbm(p * 1.5 + u_seed) + 0.15 * uv.x; c = pal(g); c += (hash(gl_FragCoord.xy) - 0.5) * 0.12; }
  else if (k == 6){ vec2 q = p * 2.0; float r = length(q); float w = sin(r * 30.0 - t * 4.0 + sin(atan(q.y, q.x) * (3.0 + floor(hash(vec2(u_seed))*4.0))) * 2.0); c = mix(pal(0.0), pal(1.0), smoothstep(-0.2, 0.2, w)); }
  else if (k == 7){ c = mix(pal(0.85), pal(0.45), uv.y); vec2 sun = vec2(0.15 * a.x, 0.18); c = mix(c, pal(1.0), smoothstep(0.13, 0.12, length(p - sun))); c += pal(1.0) * exp(-length(p - sun) * 4.0) * 0.3; for (int i = 0; i < 4; i++){ float fi = float(i); float hgt = -0.05 - fi * 0.1 + 0.12 * fbm(vec2(p.x * (1.5 + fi*0.6) + u_seed + fi*3.0, fi)); if (p.y < hgt) c = mix(pal(0.35 - fi*0.08), c, 0.15 + fi*0.0) * (0.9 - fi*0.05); } }
  else if (k == 8){ vec2 q = p * 2.2 + u_seed; vec2 w = vec2(fbm(q + t*0.4), fbm(q + 5.2 - t*0.3)); float f = fbm(q + 3.0 * w); c = pal(f * 1.3 - 0.15); c = mix(c, vec3(1.0), smoothstep(0.02, 0.0, abs(fract(f * 6.0) - 0.5) - 0.47) * 0.2); }
  else if (k == 9){ c = mix(vec3(0.01, 0.015, 0.05), pal(0.15) * 0.6, uv.y * 0.6); c += step(0.997, hash(floor(gl_FragCoord.xy / 1.5))) * hash(gl_FragCoord.xy) ; for (int i = 0; i < 3; i++){ float fi = float(i); float y = 0.62 - fi*0.08 + 0.1*sin(uv.x*3.0 + t + fi + u_seed); float d = uv.y - y; c += pal(0.5 + fi*0.2) * smoothstep(0.0, 0.02, d) * exp(-d*8.0) * (0.4 + 0.6*vnoise(vec2(uv.x*30.0, t + fi))) * 0.5; } float m = 0.12*fbm(vec2(p.x*3.0, u_seed)); if (uv.y < 0.2 + m) c = vec3(0.01, 0.012, 0.02); }
  else if (k == 10){ float f = 0.0; for (int i = 0; i < 6; i++){ vec2 o = (h2s(float(i)) - 0.5) * a * 0.8 + 0.15*vec2(sin(t*1.3 + float(i)*1.7), cos(t + float(i))); f += 0.02 / dot(p - o, p - o); } c = f > 1.0 ? pal(0.5 + 0.4 * clamp(f*0.1, 0.0, 1.0)) * (0.8 + 0.25*clamp(1.0/f, 0.0, 1.0)) : pal(0.05 + f * 0.2); c += smoothstep(1.0, 1.06, f) * smoothstep(1.2, 1.06, f) * 0.25; }
  else { c = pal(0.95); vec2 q = uv * vec2(3.0, 2.0); vec2 id = floor(q); vec2 f = fract(q) - 0.5; float h = hash(id + u_seed); vec3 col = pal(floor(h * 4.0) / 4.0 + 0.05); int sh = int(hash(id + u_seed + 1.0) * 4.0); float d = sh == 0 ? length(f) - 0.4 : sh == 1 ? abs(f.x) + abs(f.y) - 0.45 : sh == 2 ? length(f - vec2(-0.5, -0.5)) - 0.95 : sdBox(f, vec2(0.38)); c = mix(pal(0.85 - floor(hash(id + u_seed + 2.0) * 3.0) * 0.12), col, step(d, 0.0)); }
  outColor = vec4(clamp(c, 0.0, 1.0), 1.0);
}`;
function bgUniforms(kind, seed) {
  const pal = BG_PALETTES[Math.abs(Math.floor(seed * 7.31 + kind * 3)) % BG_PALETTES.length];
  const u = { u_kind: kind, u_seed: (seed % 97) + 0.37 };
  pal.forEach((h, i) => u['u_c' + i] = hexToRgb(h));
  return u;
}
