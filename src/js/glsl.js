// Shared GLSL for every Stipple effect. Effects are fragment shaders that read
// u_texture (previous pass / previous effect) and write outColor.
const GLSL_UNIFORMS = `uniform sampler2D u_texture;   // current input (previous pass or previous effect)
uniform sampler2D u_input;     // the input this effect started from (multi-pass)
uniform sampler2D u_history;   // previous finished frame (feedback effects)
uniform sampler2D u_image;     // optional second image
uniform sampler2D u_glyphs;    // glyph atlas for type effects
uniform sampler2D u_hud;       // per-effect HUD canvas (premultiplied)
uniform vec2 u_resolution;
uniform vec2 u_mouse;          // px, origin bottom-left; far away when unused
uniform vec2 u_imageRes;
uniform vec2 u_glyphGrid;      // atlas columns, rows
uniform float u_glyphCount;
uniform float u_imageLoaded;
uniform float u_time;          // seconds
uniform float u_clock;         // motion clock (advances only while motion is on)
uniform float u_pass;
uniform float u_dt;
uniform float u_historyReady;
`;
const GLSL_HEADER = `#version 300 es\nprecision highp float;\nprecision highp int;\n` + GLSL_UNIFORMS + `in vec2 v_uv;\nout vec4 outColor;\n`;

const GLSL_LIB = `
#define PI 3.14159265359
#define TAU 6.28318530718
float luma(vec3 c){ return dot(c, vec3(0.299, 0.587, 0.114)); }
float hash(vec2 p){ p = fract(p*vec2(123.34, 456.21)); p += dot(p, p+45.32); return fract(p.x*p.y); }
float hash1(float n){ return fract(sin(n*12.9898)*43758.5453); }
vec2 hash2(vec2 p){ float n = hash(p); return vec2(n, hash(p + n + 17.17)); }
vec3 hash3(vec2 p){ float a = hash(p); float b = hash(p + a*31.7 + 3.1); return vec3(a, b, hash(p + b*13.3 + 7.7)); }
float vnoise(vec2 p){
  vec2 i = floor(p), f = fract(p); vec2 u = f*f*(3.0-2.0*f);
  return mix(mix(hash(i), hash(i+vec2(1,0)), u.x), mix(hash(i+vec2(0,1)), hash(i+vec2(1,1)), u.x), u.y);
}
float fbm(vec2 p){ float s = 0.0, a = 0.5; for(int i=0;i<5;i++){ s += a*vnoise(p); p = p*2.03 + 7.1; a *= 0.5; } return s; }
float fbm3(vec2 p){ float s = 0.0, a = 0.5; for(int i=0;i<3;i++){ s += a*vnoise(p); p = p*2.07 + 3.7; a *= 0.5; } return s/0.875; }
mat2 rot(float a){ float c = cos(a), s = sin(a); return mat2(c, -s, s, c); }
vec3 hsv2rgb(vec3 c){ vec3 p = abs(fract(c.xxx + vec3(0., 2./3., 1./3.))*6.0 - 3.0); return c.z * mix(vec3(1.0), clamp(p-1.0, 0.0, 1.0), c.y); }
vec3 rgb2hsv(vec3 c){
  vec4 K = vec4(0., -1./3., 2./3., -1.);
  vec4 p = mix(vec4(c.bg, K.wz), vec4(c.gb, K.xy), step(c.b, c.g));
  vec4 q = mix(vec4(p.xyw, c.r), vec4(c.r, p.yzx), step(p.x, c.r));
  float d = q.x - min(q.w, q.y); float e = 1.0e-10;
  return vec3(abs(q.z + (q.w - q.y)/(6.0*d + e)), d/(q.x + e), q.x);
}
vec3 saturateC(vec3 c, float s){ return mix(vec3(luma(c)), c, s); }
vec3 contrastC(vec3 c, float k){ return clamp((c - 0.5)*k + 0.5, 0.0, 1.0); }
vec3 hueShift(vec3 c, float h){ vec3 v = rgb2hsv(c); v.x = fract(v.x + h); return hsv2rgb(v); }
vec3 tex(vec2 uv){ return texture(u_texture, uv).rgb; }
vec3 texIn(vec2 uv){ return texture(u_input, uv).rgb; }
vec3 texPx(vec2 px){ return texture(u_texture, px / u_resolution).rgb; }
vec2 aspectVec(){ return vec2(u_resolution.x / u_resolution.y, 1.0); }
float scaleK(){ return max(u_resolution.x, u_resolution.y) / 1000.0; }
// Separable gaussian along one axis, sigma in px. 33 taps, stride grows with sigma.
vec3 gaussAxis(sampler2D t, vec2 uv, vec2 dir, float sigma){
  if (sigma < 0.3) return texture(t, uv).rgb;
  float stride = max(1.0, sigma / 5.0);
  vec2 stepv = dir / u_resolution * stride;
  vec3 sum = vec3(0.0); float wsum = 0.0;
  for (int i = -16; i <= 16; i++){
    float x = float(i) * stride; float w = exp(-0.5 * x*x / (sigma*sigma));
    sum += texture(t, uv + stepv * float(i)).rgb * w; wsum += w;
  }
  return sum / wsum;
}
vec3 boxBlur(sampler2D t, vec2 uv, float r){
  vec2 px = r / u_resolution; vec3 s = vec3(0.0);
  for (int y=-2;y<=2;y++) for (int x=-2;x<=2;x++) s += texture(t, uv + vec2(x,y)*px*0.5).rgb;
  return s / 25.0;
}
vec3 discBlur(sampler2D t, vec2 uv, float r){
  vec3 s = texture(t, uv).rgb; float n = 1.0;
  for (int i = 0; i < 24; i++){
    float a = float(i) * 2.39996; float rr = sqrt(float(i)+0.5)/sqrt(24.0) * r;
    s += texture(t, uv + vec2(cos(a), sin(a)) * rr / u_resolution).rgb; n += 1.0;
  }
  return s / n;
}
vec2 sobel(sampler2D t, vec2 uv, float r){
  vec2 o = r / u_resolution;
  float tl = luma(texture(t, uv + vec2(-o.x, o.y)).rgb), tc = luma(texture(t, uv + vec2(0, o.y)).rgb), tr = luma(texture(t, uv + vec2(o.x, o.y)).rgb);
  float ml = luma(texture(t, uv + vec2(-o.x, 0)).rgb), mr = luma(texture(t, uv + vec2(o.x, 0)).rgb);
  float bl = luma(texture(t, uv + vec2(-o.x, -o.y)).rgb), bc = luma(texture(t, uv + vec2(0, -o.y)).rgb), br = luma(texture(t, uv + vec2(o.x, -o.y)).rgb);
  return vec2((tr + 2.0*mr + br) - (tl + 2.0*ml + bl), (tl + 2.0*tc + tr) - (bl + 2.0*bc + br));
}
float bayer2(vec2 a){ a = floor(a); return fract(dot(a, vec2(0.5, a.y*0.75))); }
float bayer4(vec2 a){ return bayer2(0.5*a)*0.25 + bayer2(a); }
float bayer8(vec2 a){ return bayer4(0.5*a)*0.25 + bayer2(a); }
float ign(vec2 p){ return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }
vec3 blendMode(vec3 a, vec3 b, float mode){
  int m = int(mode + 0.5);
  if (m == 1) return 1.0 - (1.0-a)*(1.0-b);
  if (m == 2) return a*b;
  if (m == 3) return mix(2.0*a*b, 1.0 - 2.0*(1.0-a)*(1.0-b), step(0.5, a));
  if (m == 4) return min(a + b, 1.0);
  if (m == 5) return max(a, b);
  if (m == 6) return min(a, b);
  if (m == 7) return abs(a - b);
  if (m == 8) return mix(a - (1.0-2.0*b)*a*(1.0-a), a + (2.0*b-1.0)*(sqrt(a)-a), step(0.5, b));
  return b;
}
vec3 ramp3(float t, vec3 a, vec3 b, vec3 c){ t = clamp(t,0.,1.); return t < 0.5 ? mix(a, b, t*2.0) : mix(b, c, t*2.0-1.0); }
vec3 ramp4(float t, vec3 a, vec3 b, vec3 c, vec3 d){ t = clamp(t,0.,1.)*3.0; return t < 1.0 ? mix(a,b,t) : t < 2.0 ? mix(b,c,t-1.0) : mix(c,d,t-2.0); }
vec3 ramp5(float t, vec3 a, vec3 b, vec3 c, vec3 d, vec3 e){ t = clamp(t,0.,1.)*4.0; return t<1.0?mix(a,b,t):t<2.0?mix(b,c,t-1.0):t<3.0?mix(c,d,t-2.0):mix(d,e,t-3.0); }
vec3 cosPal(float t, vec3 a, vec3 b, vec3 c, vec3 d){ return a + b*cos(TAU*(c*t + d)); }
vec3 rainbow(float t){ return 0.5 + 0.5*cos(TAU*(t + vec3(0.0, 0.33, 0.67))); }
float sdBox(vec2 p, vec2 b){ vec2 d = abs(p) - b; return length(max(d,0.0)) + min(max(d.x,d.y),0.0); }
float sdRoundBox(vec2 p, vec2 b, float r){ vec2 q = abs(p) - b + r; return min(max(q.x,q.y),0.0) + length(max(q,0.0)) - r; }
float sdHex(vec2 p, float r){ const vec3 k = vec3(-0.866025404,0.5,0.577350269); p = abs(p); p -= 2.0*min(dot(k.xy,p),0.0)*k.xy; p -= vec2(clamp(p.x,-k.z*r,k.z*r), r); return length(p)*sign(p.y); }
float sdTri(vec2 p, float r){ const float k = 1.7320508; p.x = abs(p.x) - r; p.y = p.y + r/k; if (p.x + k*p.y > 0.0) p = vec2(p.x - k*p.y, -k*p.x - p.y)/2.0; p.x -= clamp(p.x, -2.0*r, 0.0); return -length(p)*sign(p.y); }
float sdStar(vec2 p, float r, float n, float m){
  float an = PI/n, en = PI/m; vec2 acs = vec2(cos(an), sin(an)), ecs = vec2(cos(en), sin(en));
  float bn = mod(atan(p.x, p.y), 2.0*an) - an; p = length(p)*vec2(cos(bn), abs(sin(bn)));
  p -= r*acs; p += ecs*clamp(-dot(p, ecs), 0.0, r*acs.y/ecs.y); return length(p)*sign(p.x);
}
float sdSeg(vec2 p, vec2 a, vec2 b){ vec2 pa = p-a, ba = b-a; float h = clamp(dot(pa,ba)/dot(ba,ba), 0.0, 1.0); return length(pa - ba*h); }
// Voronoi: x = distance to nearest seed, y = id hash, z = distance to cell edge, w unused
vec4 voronoi(vec2 p, float jitter){
  vec2 n = floor(p), f = fract(p); vec2 mg, mr; float md = 8.0;
  for (int j=-1;j<=1;j++) for (int i=-1;i<=1;i++){
    vec2 g = vec2(i,j); vec2 o = hash2(n+g)*jitter + (1.0-jitter)*0.5; vec2 r = g + o - f; float d = dot(r,r);
    if (d < md){ md = d; mr = r; mg = g; }
  }
  float ed = 8.0;
  for (int j=-2;j<=2;j++) for (int i=-2;i<=2;i++){
    vec2 g = mg + vec2(i,j); vec2 o = hash2(n+g)*jitter + (1.0-jitter)*0.5; vec2 r = g + o - f;
    if (dot(mr-r,mr-r) > 0.00001) ed = min(ed, dot(0.5*(mr+r), normalize(r-mr)));
  }
  return vec4(sqrt(md), hash(n+mg), ed, 0.0);
}
vec2 voronoiCenter(vec2 p, float jitter){
  vec2 n = floor(p), f = fract(p); float md = 8.0; vec2 best = vec2(0);
  for (int j=-1;j<=1;j++) for (int i=-1;i<=1;i++){
    vec2 g = vec2(i,j); vec2 o = hash2(n+g)*jitter + (1.0-jitter)*0.5; vec2 r = g + o - f; float d = dot(r,r);
    if (d < md){ md = d; best = n + g + o; }
  }
  return best;
}
float glyphSample(float idx, vec2 cellUV){
  idx = clamp(floor(idx), 0.0, max(u_glyphCount - 1.0, 0.0));
  float cx = mod(idx, u_glyphGrid.x), cy = floor(idx / u_glyphGrid.x);
  vec2 uv = (vec2(cx, cy) + vec2(cellUV.x, 1.0 - cellUV.y)) / u_glyphGrid;
  return texture(u_glyphs, uv).r;
}
vec3 grainN(vec2 p, float t){ return vec3(hash(p + fract(t)*91.7) - 0.5); }
vec3 paperTex(vec2 px, vec3 paper){ float n = fbm(px*0.02)*0.06 + (hash(px)-0.5)*0.05; return paper * (1.0 - 0.05) + n; }
vec3 hex2(vec3 c){ return c; }
`;

const VERT_SRC = `#version 300 es
in vec2 a_position;
out vec2 v_uv;
uniform vec4 u_crop;      // x, y, w, h in source uv (bottom-left origin)
void main(){
  v_uv = u_crop.xy + (a_position*0.5 + 0.5) * u_crop.zw;
  gl_Position = vec4(a_position, 0.0, 1.0);
}`;
