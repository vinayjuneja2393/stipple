// ---------- BASIC ----------
def({ id: 'curve', name: 'Curve', cat: 'Basic', desc: 'Tone curves, exposure and per-channel balance.',
  c: [['brightness', 'Brightness', 0, 2, 0.01, 1], ['exposure', 'Exposure', -4, 4, 0.01, 0], ['contrast', 'Contrast', 0, 2, 0.01, 1],
    ['shadows', 'Shadows', -0.5, 0.5, 0.01, 0], ['midtones', 'Midtones', -0.5, 0.5, 0.01, 0], ['highlights', 'Highlights', -0.5, 0.5, 0.01, 0],
    ['red', 'Red', -0.5, 0.5, 0.01, 0], ['green', 'Green', -0.5, 0.5, 0.01, 0], ['blue', 'Blue', -0.5, 0.5, 0.01, 0],
    ['pointM1', 'Master 1', 0, 1, 0.001, 0.2], ['pointM2', 'Master 2', 0, 1, 0.001, 0.4], ['pointM3', 'Master 3', 0, 1, 0.001, 0.6], ['pointM4', 'Master 4', 0, 1, 0.001, 0.8],
    ['pointR1', 'Red 1', 0, 1, 0.001, 0.2], ['pointR2', 'Red 2', 0, 1, 0.001, 0.4], ['pointR3', 'Red 3', 0, 1, 0.001, 0.6], ['pointR4', 'Red 4', 0, 1, 0.001, 0.8],
    ['pointG1', 'Green 1', 0, 1, 0.001, 0.2], ['pointG2', 'Green 2', 0, 1, 0.001, 0.4], ['pointG3', 'Green 3', 0, 1, 0.001, 0.6], ['pointG4', 'Green 4', 0, 1, 0.001, 0.8],
    ['pointB1', 'Blue 1', 0, 1, 0.001, 0.2], ['pointB2', 'Blue 2', 0, 1, 0.001, 0.4], ['pointB3', 'Blue 3', 0, 1, 0.001, 0.6], ['pointB4', 'Blue 4', 0, 1, 0.001, 0.8]],
  fs: `
float cr(float p0, float p1, float p2, float p3, float t){ return 0.5*((2.0*p1) + (-p0+p2)*t + (2.0*p0-5.0*p1+4.0*p2-p3)*t*t + (-p0+3.0*p1-3.0*p2+p3)*t*t*t); }
float curve5(float x, float a, float b, float c, float d){
  float y[6]; y[0]=0.0; y[1]=a; y[2]=b; y[3]=c; y[4]=d; y[5]=1.0;
  x = clamp(x, 0.0, 1.0); float s = x*5.0; int i = int(min(floor(s), 4.0)); float t = s - float(i);
  float p0 = y[max(i-1,0)], p1 = y[i], p2 = y[i+1], p3 = y[min(i+2,5)];
  return clamp(cr(p0,p1,p2,p3,t), 0.0, 1.0);
}
void main(){
  vec3 c = tex(v_uv);
  c *= u_brightness * exp2(u_exposure);
  c = (c - 0.5)*u_contrast + 0.5;
  float l = luma(clamp(c,0.,1.));
  float sh = 1.0 - smoothstep(0.0, 0.5, l), hi = smoothstep(0.5, 1.0, l), mid = 1.0 - sh - hi;
  c += u_shadows*sh + u_highlights*hi;
  c = pow(clamp(c,0.,1.), vec3(exp2(-u_midtones*2.0*max(mid,0.0)*1.6)));
  c += vec3(u_red, u_green, u_blue) * 0.5 * (1.0 - abs(c - 0.5)*1.2);
  c = clamp(c, 0.0, 1.0);
  c = vec3(curve5(c.r,u_pointM1,u_pointM2,u_pointM3,u_pointM4), curve5(c.g,u_pointM1,u_pointM2,u_pointM3,u_pointM4), curve5(c.b,u_pointM1,u_pointM2,u_pointM3,u_pointM4));
  c = vec3(curve5(c.r,u_pointR1,u_pointR2,u_pointR3,u_pointR4), curve5(c.g,u_pointG1,u_pointG2,u_pointG3,u_pointG4), curve5(c.b,u_pointB1,u_pointB2,u_pointB3,u_pointB4));
  outColor = vec4(c, 1.0);
}`, ui: 'curve' });

def({ id: 'color-adjust', name: 'Color Adjust', cat: 'Basic', desc: 'Hue, saturation, grayscale, sepia and invert.',
  c: [['hue', 'Hue', -3.142, 3.142, 0.01, 0], ['saturation', 'Saturation', 0, 2, 0.01, 1], ['grayscale', 'Grayscale', 0, 1, 0.01, 0], ['sepia', 'Sepia', 0, 1, 0.01, 0], ['invert', 'Invert', 0, 1, 0.01, 0]],
  fs: `void main(){
  vec3 c = tex(v_uv);
  c = hueShift(c, u_hue / TAU);
  c = clamp(saturateC(c, u_saturation), 0.0, 1.0);
  c = mix(c, vec3(luma(c)), u_grayscale);
  vec3 sep = vec3(dot(c, vec3(.393,.769,.189)), dot(c, vec3(.349,.686,.168)), dot(c, vec3(.272,.534,.131)));
  c = mix(c, clamp(sep,0.,1.), u_sepia);
  c = mix(c, 1.0 - c, u_invert);
  outColor = vec4(c, 1.0);
}` });

def({ id: 'sharpen', name: 'Sharpen', cat: 'Basic', desc: 'Unsharp mask with clarity for local contrast.',
  c: [['amount', 'Amount', 0, 3, 0.01, 0.9], ['radius', 'Radius', 0.4, 6, 0.1, 1.6], ['clarity', 'Clarity', 0, 1, 0.01, 0.35], ['threshold', 'Edge threshold', 0, 0.2, 0.005, 0.02], ['blend', 'Blend', 0, 1, 0.01, 1]],
  fs: `void main(){
  vec3 c = tex(v_uv);
  float k = scaleK();
  vec3 b = discBlur(u_texture, v_uv, u_radius*k*1.4);
  vec3 d = c - b;
  float m = smoothstep(u_threshold, u_threshold + 0.02, length(d));
  vec3 s = c + d * u_amount * m;
  vec3 wide = discBlur(u_texture, v_uv, 18.0*k);
  float l = luma(c);
  s += (c - wide) * u_clarity * 1.2 * (1.0 - abs(l - 0.5)*1.6);
  outColor = vec4(mix(c, clamp(s,0.,1.), u_blend), 1.0);
}` });

const BLUR_PASSES = [
`void main(){
  int t = int(u_type + 0.5); float k = scaleK(); float r = u_radius * k;
  if (t == 0) outColor = vec4(gaussAxis(u_texture, v_uv, vec2(1,0), r*0.5), 1.0);
  else if (t == 1){ vec3 s = vec3(0); for(int i=-12;i<=12;i++) s += texture(u_texture, v_uv + vec2(float(i)*r/12.0,0)/u_resolution).rgb; outColor = vec4(s/25.0, 1.0); }
  else if (t == 2){ vec2 dir = vec2(cos(radians(u_angle)), sin(radians(u_angle))); vec3 s = vec3(0); float n = 8.0 + u_quality*8.0; for(int i=0;i<40;i++){ if(float(i)>=n) break; float f = float(i)/(n-1.0) - 0.5; s += texture(u_texture, v_uv + dir*f*r*2.0/u_resolution).rgb; } outColor = vec4(s/n, 1.0); }
  else if (t == 3){ vec2 c = vec2(0.5); vec3 s = vec3(0); float n = 8.0 + u_quality*8.0; for(int i=0;i<40;i++){ if(float(i)>=n) break; float f = float(i)/n; s += texture(u_texture, c + (v_uv - c)*(1.0 - f*r*0.004)).rgb; } outColor = vec4(s/n, 1.0); }
  else { vec3 s = vec3(0); for(int i=0;i<6;i++){ float a = float(i)*1.0472 + 0.3; s += texture(u_texture, v_uv + vec2(cos(a),sin(a))*r*0.6/u_resolution).rgb; } outColor = vec4(mix(tex(v_uv), s/6.0, 0.7), 1.0); }
}`,
`void main(){
  int t = int(u_type + 0.5); float r = u_radius * scaleK();
  if (t == 0) outColor = vec4(gaussAxis(u_texture, v_uv, vec2(0,1), r*0.5), 1.0);
  else if (t == 1){ vec3 s = vec3(0); for(int i=-12;i<=12;i++) s += texture(u_texture, v_uv + vec2(0,float(i)*r/12.0)/u_resolution).rgb; outColor = vec4(s/25.0, 1.0); }
  else outColor = vec4(tex(v_uv), 1.0);
}`,
`void main(){ outColor = vec4(mix(texIn(v_uv), tex(v_uv), u_mix), 1.0); }`];
def({ id: 'blur', name: 'Blur', cat: 'Basic', desc: 'Gaussian, box, directional, radial and ghost blur.',
  c: [['type', 'Type', ['Gaussian', 'Box', 'Directional', 'Radial', 'Ghost'], 0], ['radius', 'Radius', 0, 100, 0.1, 12], ['angle', 'Direction', 0, 360, 1, 0], ['quality', 'Quality', 1, 4, 1, 3], ['mix', 'Mix', 0, 1, 0.01, 1]],
  passes: BLUR_PASSES });

def({ id: 'noise', name: 'Noise', cat: 'Basic', desc: 'Film grain, digital noise, dust and more.',
  c: [['mode', 'Type', ['Film', 'Digital', 'Gaussian', 'Dust', 'Salt & Pepper', 'Perlin'], 0], ['amount', 'Noise amount', 0, 1, 0.01, 0.35], ['grain', 'Fine grain', 0, 1, 0.01, 0.25], ['size', 'Scale', 1, 12, 0.1, 1.5], ['tone', 'Shadows / Highlights', -1, 1, 0.01, 0], ['blend', 'Blend Mode', ['Overlay', 'Add', 'Soft Light', 'Multiply'], 0], ['speed', 'Animation', 0, 4, 0.1, 1], ['monochrome', 'Monochrome', true]],
  fs: `
vec3 n3(vec2 p, float t){ return u_monochrome > 0.5 ? vec3(hash(p + t)) : vec3(hash(p + t), hash(p + t + 13.1), hash(p + t + 27.7)); }
void main(){
  vec3 c = tex(v_uv);
  float k = scaleK(); vec2 P = gl_FragCoord.xy / (u_size * k);
  float t = floor(u_time * 24.0 * u_speed) * 0.137 * step(0.01, u_speed);
  int m = int(u_mode + 0.5);
  vec3 n;
  if (m == 0){ n = (n3(floor(P), t) - 0.5) * 0.8 + (n3(floor(P*0.5), t+3.0) - 0.5)*0.5; }
  else if (m == 1){ vec3 a = n3(floor(P), t); n = (a - 0.5) * vec3(1.0, 0.7, 1.2); }
  else if (m == 2){ vec3 a = n3(floor(P), t), b = n3(floor(P)+7.3, t); n = sqrt(-2.0*log(max(a,1e-4)))*cos(TAU*b)*0.25; }
  else if (m == 3){ float d = step(0.997 - u_amount*0.01, hash(floor(P*0.3) + t)); float s = step(0.9985, hash(floor(P*0.15)+t+1.0)); n = vec3(d*0.7 - s*0.8); }
  else if (m == 4){ float h = hash(floor(P) + t); n = vec3(h > 0.97 ? 0.9 : h < 0.03 ? -0.9 : 0.0); }
  else { vec2 q = P*0.05 + t*0.5; n = vec3(fbm(q) - 0.5) * 1.6; if (u_monochrome < 0.5) n *= vec3(1.0, 0.85+0.3*vnoise(q*1.3), 1.0); }
  n += (n3(gl_FragCoord.xy, t + 1.3) - 0.5) * u_grain * 0.6;
  float l = luma(c);
  float w = 1.0 - abs(l - 0.5)*1.2; w *= 1.0 + u_tone * (l - 0.5) * 2.0; w = max(w, 0.15);
  n *= u_amount * w;
  int b = int(u_blend + 0.5);
  vec3 r;
  if (b == 0) r = c + n * (1.0 - abs(c - 0.5));
  else if (b == 1) r = c + n * 0.6;
  else if (b == 2){ vec3 g = 0.5 + n; r = mix(c - (1.0-2.0*g)*c*(1.0-c), c + (2.0*g-1.0)*(sqrt(c)-c), step(0.5, g)); }
  else r = c * (1.0 + n);
  outColor = vec4(clamp(r, 0.0, 1.0), 1.0);
}` });

def({ id: 'vignette', name: 'Vignette', cat: 'Basic', desc: 'Darken or tint the edges of the frame.',
  c: [['amount', 'Amount', 0, 1, 0.01, 0.45], ['midpoint', 'Midpoint', 0.05, 0.95, 0.01, 0.55], ['softness', 'Softness', 0.01, 1, 0.01, 0.5], ['roundness', 'Roundness', 0.25, 2, 0.01, 1], ['color', 'Color', '#000000']],
  fs: `void main(){
  vec3 c = tex(v_uv);
  vec2 d = (v_uv - 0.5) * 2.0;
  vec2 a = aspectVec(); d *= mix(vec2(1.0), a / max(a.x, 1.0), clamp(u_roundness, 0.0, 1.0));
  float p = 2.0 / max(u_roundness, 0.25) * 1.0;
  float r = pow(pow(abs(d.x), p) + pow(abs(d.y), p), 1.0/p) * 0.7071;
  float v = smoothstep(u_midpoint - u_softness*0.5, u_midpoint + u_softness*0.5, r);
  outColor = vec4(mix(c, u_color, v * u_amount), 1.0);
}` });

def({ id: 'bloom', name: 'Bloom', cat: 'Basic', desc: 'Bright areas bleed soft light into the frame.',
  c: [['threshold', 'Threshold', 0, 1, 0.01, 0.5], ['intensity', 'Bloom Intensity', 0, 2, 0.01, 0.95], ['radius', 'Radius', 1, 14, 0.1, 7], ['glow', 'Glow', 0, 1, 0.01, 0], ['warmth', 'Warmth', -1, 1, 0.01, 0]],
  passes: [
`void main(){ float s = u_radius * 3.0 * scaleK(); vec2 st = vec2(1,0); vec3 acc = vec3(0); float ws = 0.0;
  for (int i=-16;i<=16;i++){ float x = float(i)*max(1.0,s/5.0); float w = exp(-0.5*x*x/(s*s)); vec3 c = texture(u_texture, v_uv + st*x/u_resolution).rgb; float l = luma(c); c *= smoothstep(u_threshold, u_threshold + 0.25, l); acc += c*w; ws += w; }
  outColor = vec4(acc/ws, 1.0); }`,
`void main(){ outColor = vec4(gaussAxis(u_texture, v_uv, vec2(0,1), u_radius*3.0*scaleK()), 1.0); }`,
`void main(){ vec3 base = texIn(v_uv); vec3 b = tex(v_uv);
  vec3 tint = vec3(1.0 + u_warmth*0.35, 1.0 + u_warmth*0.05, 1.0 - u_warmth*0.35);
  vec3 c = base + b * u_intensity * 1.4 * tint;
  vec3 soft = discBlur(u_input, v_uv, u_radius*4.0*scaleK());
  c = mix(c, 1.0 - (1.0 - c)*(1.0 - soft*0.6*tint), u_glow);
  outColor = vec4(clamp(c,0.,1.), 1.0); }`] });

def({ id: 'tilt-shift', name: 'Tilt Shift', cat: 'Basic', desc: 'Turns real places into miniature toy worlds.',
  c: [['blurType', 'Blur Type', ['Gaussian', 'Ghost'], 0], ['type', 'Type', ['Linear', 'Radial'], 0], ['centerX', 'Focus X', 0, 1, 0.01, 0.5], ['centerY', 'Focus Y', 0, 1, 0.01, 0.5], ['focusWidth', 'Focus width', 0.02, 2, 0.01, 0.25], ['blur', 'Blur', 0, 1, 0.01, 0.6], ['angle', 'Angle', 0, 180, 1, 0], ['blend', 'Blend', 0, 1, 0.01, 1]],
  handles: [['centerX', 'centerY', 'Focus point']],
  passes: [
`void main(){ float s = u_blur*24.0*scaleK(); outColor = vec4(u_blurType > 0.5 ? tex(v_uv) : gaussAxis(u_texture, v_uv, vec2(1,0), s), 1.0); }`,
`void main(){ float s = u_blur*24.0*scaleK(); outColor = vec4(u_blurType > 0.5 ? tex(v_uv) : gaussAxis(u_texture, v_uv, vec2(0,1), s), 1.0); }`,
`void main(){
  vec3 src = texIn(v_uv);
  float s = u_blur*24.0*scaleK();
  vec3 b;
  if (u_blurType > 0.5){ b = vec3(0); for(int i=0;i<8;i++){ float a = float(i)*0.785 + 0.2; b += texture(u_input, v_uv + vec2(cos(a),sin(a))*s*0.9/u_resolution).rgb; } b = mix(src, b/8.0, 0.85); }
  else b = tex(v_uv);
  vec2 P = vec2(v_uv.x, 1.0 - v_uv.y) * u_resolution; vec2 F = vec2(u_centerX, u_centerY) * u_resolution; vec2 d = P - F;
  float dist; float a = radians(u_angle);
  if (u_type > 0.5) dist = length(d) / (min(u_resolution.x,u_resolution.y)*0.5);
  else dist = abs(-d.x*sin(a) + d.y*cos(a)) / u_resolution.y;
  float hf = u_focusWidth*0.5; float feather = hf*0.65 + 0.04;
  float m = clamp((dist - hf)/feather, 0.0, 1.0) * u_blend;
  vec3 c = mix(src, b, m);
  c = mix(c, saturateC(c, 1.15), m*0.6);
  outColor = vec4(c, 1.0);
}`] });

def({ id: 'duotone', name: 'Duotone', cat: 'Basic', desc: 'Two-colour print look mapped from tones.',
  c: [['pixelsColor', 'Shadow color', '#2f4bff'], ['baseColor', 'Highlight color', '#fbe7c0'], ['swap', 'Swap colors', false], ['contrast', 'Contrast', -1, 1, 0.01, 0.15], ['midpoint', 'Balance', 0, 1, 0.01, 0.5], ['detail', 'Detail', 0, 1, 0.01, 0.3], ['grain', 'Print Grain', 0, 1, 0.01, 0], ['strength', 'Strength', 0, 1, 0.01, 1]],
  fs: `void main(){
  vec3 c = tex(v_uv); float l = luma(c);
  float wide = luma(discBlur(u_texture, v_uv, 10.0*scaleK()));
  l = clamp(l + (l - wide) * u_detail * 1.5, 0.0, 1.0);
  l = clamp((l - u_midpoint) * (1.0 + u_contrast*1.5) + 0.5, 0.0, 1.0);
  l += (hash(gl_FragCoord.xy) - 0.5) * u_grain * 0.25;
  vec3 a = u_pixelsColor, b = u_baseColor; if (u_swap > 0.5){ vec3 t = a; a = b; b = t; }
  vec3 d = mix(a, b, smoothstep(0.0, 1.0, l));
  outColor = vec4(mix(c, d, u_strength), 1.0);
}` });

// ---------- DITHER ----------
const DITHER_OUT = `
vec3 finishInk(vec3 src, vec3 inkLayer, float inkMask){
  vec3 bd = mix(u_background, src, u_backdrop);
  vec3 blended = blendMode(bd, inkLayer, u_blendMode);
  vec3 r = mix(bd, blended, inkMask * u_opacity);
  return mix(src, r, u_blend);
}`;
def({ id: 'dither', name: 'Dither', cat: 'Dither', desc: 'Classic 1-bit dithering: error diffusion looks and Bayer.',
  c: [['algorithm', 'Algorithm', ['Floyd-Steinberg', 'Atkinson', 'Bayer 8×8', 'Bayer 4×4', 'Blue Noise'], 2], ['size', 'Size', 1, 100, 1, 90], ['density', 'Density', 1, 10, 1, 10], ['exposure', 'Exposure', 0, 2, 0.01, 0.7], ['color', 'Source color', 0, 1, 0.01, 0], ['opacity', 'Opacity', 0, 1, 0.01, 1], ['blendMode', 'Blending mode', ['Normal', 'Screen', 'Multiply', 'Overlay', 'Add', 'Lighten', 'Darken'], 0], ['backdrop', 'Show photo', 0, 1, 0.01, 0], ['background', 'Background', '#000000'], ['ink', 'Ink', '#ffffff'], ['blend', 'Blend', 0, 1, 0.01, 1]],
  motion: { def: 'breathe', swell: [['exposure', 0.18]] },
  fs: DITHER_OUT + `
void main(){
  float px = max(1.0, (10.0 - u_size*0.09) * scaleK());
  vec2 cell = floor(gl_FragCoord.xy / px);
  vec2 uvc = (cell + 0.5) * px / u_resolution;
  vec3 src = tex(v_uv); vec3 c = tex(uvc);
  float contrast = 1.0 + (u_density/10.0)*0.6;
  float v = clamp(pow(luma(c), 1.0/contrast) * u_exposure * 1.25, 0.0, 1.0);
  int a = int(u_algorithm + 0.5); float th;
  if (a == 0){ th = fract(ign(cell) + 0.5*hash(floor(cell/7.0))); th = mix(th, ign(cell + 3.7), 0.5); }
  else if (a == 1){ th = ign(cell); v = clamp((v - 0.5)*1.35 + 0.5, 0.0, 1.0); th = 0.5 + (th - 0.5)*0.75; }
  else if (a == 2) th = bayer8(cell) + 0.5/64.0;
  else if (a == 3) th = bayer4(cell) + 0.5/16.0;
  else th = fract(ign(cell) + ign(cell*1.7 + 13.0)*0.5);
  float on = step(th, v);
  vec3 inkC = mix(u_ink, clamp(c * 1.6, 0.0, 1.0), u_color);
  outColor = vec4(finishInk(src, inkC, on), 1.0);
}` });

def({ id: 'palette-dither', name: 'Palette Dither', cat: 'Dither', desc: 'Ordered dithering into classic computer palettes.',
  c: [['palette', 'Palette', ['Game Boy', 'CGA', 'PICO-8', '1-bit Mac', 'Teletext', 'Sepia 4', 'Web 216', 'Commodore 64', 'Vaporwave'], 0], ['pixelSize', 'Pixel size', 1, 16, 1, 2], ['spread', 'Dither spread', 0, 1.4, 0.01, 0.45], ['contrast', 'Contrast', 0.5, 2, 0.01, 1.35], ['blend', 'Blend', 0, 1, 0.01, 1]],
  motion: { def: 'breathe', swell: [['spread', 0.35]] },
  fs: `
#define C(r,g,b) (vec3(r,g,b)/255.0)
vec3 nearestPal(vec3 c, int p){
  vec3 best = vec3(0); float bd = 1e9; vec3 q;
  if (p == 6){ return floor(c*5.0 + 0.5)/5.0; }
  for (int i = 0; i < 16; i++){
    if (p == 0){ if (i>3) break; q = i==0?C(15,56,15):i==1?C(48,98,48):i==2?C(139,172,15):C(155,188,15); }
    else if (p == 1){ if (i>3) break; q = i==0?C(0,0,0):i==1?C(85,255,255):i==2?C(255,85,255):C(255,255,255); }
    else if (p == 2){ q = i==0?C(0,0,0):i==1?C(29,43,83):i==2?C(126,37,83):i==3?C(0,135,81):i==4?C(171,82,54):i==5?C(95,87,79):i==6?C(194,195,199):i==7?C(255,241,232):i==8?C(255,0,77):i==9?C(255,163,0):i==10?C(255,236,39):i==11?C(0,228,54):i==12?C(41,173,255):i==13?C(131,118,156):i==14?C(255,119,168):C(255,204,170); }
    else if (p == 3){ if (i>1) break; q = i==0?C(0,0,0):C(255,255,255); }
    else if (p == 4){ if (i>7) break; q = vec3(float(i&1), float((i>>1)&1), float((i>>2)&1)); }
    else if (p == 5){ if (i>3) break; q = i==0?C(43,30,22):i==1?C(112,80,56):i==2?C(185,150,108):C(240,226,196); }
    else if (p == 7){ q = i==0?C(0,0,0):i==1?C(255,255,255):i==2?C(136,0,0):i==3?C(170,255,238):i==4?C(204,68,204):i==5?C(0,204,85):i==6?C(0,0,170):i==7?C(238,238,119):i==8?C(221,136,85):i==9?C(102,68,0):i==10?C(255,119,119):i==11?C(51,51,51):i==12?C(119,119,119):i==13?C(170,255,102):i==14?C(0,136,255):C(187,187,187); }
    else { if (i>5) break; q = i==0?C(20,12,40):i==1?C(255,113,206):i==2?C(1,205,254):i==3?C(5,255,161):i==4?C(185,103,255):C(255,251,150); }
    vec3 d = (c - q) * vec3(0.9, 1.2, 0.7); float dd = dot(d,d);
    if (dd < bd){ bd = dd; best = q; }
  }
  return best;
}
void main(){
  float px = max(1.0, u_pixelSize * scaleK());
  vec2 cell = floor(gl_FragCoord.xy / px);
  vec3 src = tex(v_uv);
  vec3 c = contrastC(tex((cell + 0.5)*px/u_resolution), u_contrast);
  float th = bayer4(cell) + 0.5/16.0 - 0.5;
  int p = int(u_palette + 0.5);
  float levels = p==3 ? 1.0 : p==0||p==1||p==5 ? 3.0 : p==6 ? 5.0 : 6.0;
  vec3 q = nearestPal(clamp(c + th * u_spread / levels * 1.6, 0.0, 1.0), p);
  outColor = vec4(mix(src, q, u_blend), 1.0);
}` });

def({ id: 'block-fault', name: 'Block Fault', cat: 'Dither', desc: 'Pixel blocks with displaced glitches and dashed outlines.', isNew: true,
  c: [['pixel', 'Pixel size', 2, 48, 0.5, 12], ['block', 'Block size', 2, 12, 1, 5], ['glitch', 'Glitch amount', 0, 1, 0.01, 0.45], ['shift', 'Displacement', 0, 1, 0.01, 0.5], ['outline', 'Dashed outlines', 0, 1, 0.01, 0.45], ['dim', 'Dimmed blocks', 0, 1, 0.01, 0.5], ['dither', 'Dither', 0, 1, 0.01, 0.5], ['grain', 'Grain', 0, 1, 0.01, 0.45],
    ['color1', 'Shadow', '#04161a'], ['color2', 'Low mid', '#0e6a6e'], ['color3', 'High mid', '#c6f432'], ['color4', 'Highlight', '#f2ffe0'], ['seed', 'Seed', 0, 99, 1, 13], ['blend', 'Blend', 0, 1, 0.01, 1]],
  fs: `void main(){
  float k = scaleK(); float px = u_pixel * k * 0.5 + 1.0; float bs = px * u_block;
  vec2 P = gl_FragCoord.xy;
  vec2 b = floor(P / bs); float s = u_seed * 1.37;
  float hb = hash(b + s);
  float row = floor(P.y / bs);
  float glitchRow = step(1.0 - u_glitch*0.6, hash(vec2(row, s + 3.0)));
  float shiftPx = (hash(vec2(row, s + 9.0)) - 0.5) * u_shift * u_resolution.x * 0.25 * glitchRow;
  vec2 Q = P + vec2(shiftPx, 0.0);
  vec2 bq = floor(Q / bs);
  vec2 cell = floor(Q / px);
  vec3 c = texPx((cell + 0.5) * px);
  float l = luma(c);
  float th = (bayer4(cell) - 0.5) * u_dither * 0.5;
  float lv = clamp(l + th, 0.0, 0.999);
  vec3 col = ramp4(floor(lv*4.0)/3.0, u_color1, u_color2, u_color3, u_color4);
  float isDim = step(1.0 - u_dim*0.5, hash(bq + s + 1.7));
  col = mix(col, col*0.35, isDim);
  if (step(1.0 - u_glitch*0.35, hash(bq + s + 5.1)) > 0.5) col = mix(col, u_color3, 0.6);
  vec2 f = fract(Q / bs) * bs;
  float edge = min(min(f.x, bs - f.x), min(f.y, bs - f.y));
  float dash = step(0.5, fract((f.x + f.y) / (px*1.5)));
  float ol = step(edge, max(1.0, k)) * dash * step(1.0 - u_outline, hash(bq + s + 2.3));
  col = mix(col, u_color4, ol);
  col += (hash(P + fract(u_time)*7.0) - 0.5) * u_grain * 0.25;
  outColor = vec4(mix(tex(v_uv), clamp(col,0.,1.), u_blend), 1.0);
}` });

// ---------- HALFTONE ----------
def({ id: 'halftone', name: 'Halftone', cat: 'Halftone', desc: 'Print dots in classic, CMYK or colour screens.',
  c: [['screen', 'Style', ['Classic', 'CMYK', 'Color Dots'], 0], ['size', 'Size', 1, 100, 1, 50], ['shape', 'Shape', ['Diamond', 'Circle', 'Cross', 'Square', 'Line'], 1], ['angle', 'Angle', 0, 90, 1, 45], ['paper', 'Paper', '#f3eee3'], ['ink', 'Ink', '#151515'], ['colorMix', 'Color Mix', 0, 1, 0.01, 0], ['contrast', 'Contrast', 0, 1, 0.01, 0.2], ['grain', 'Grain', 0, 1, 0.01, 0.25], ['fill', 'Fill', 0, 1, 0.01, 1], ['exposure', 'Exposure', 0, 2, 0.01, 1], ['scatter', 'Scatter', 0, 1, 0.01, 0], ['opacity', 'Opacity', 0, 1, 0.01, 1], ['blend', 'Blend', 0, 1, 0.01, 1]],
  motion: { def: 'breathe', swell: [['fill', 0.25, -1]], flow: [['angle', 0.4, 90]] },
  fs: `
float dotShape(vec2 f, float r, int sh){
  // f in [-0.5,0.5], r = coverage radius 0..~0.75
  if (sh == 0) return (abs(f.x) + abs(f.y)) - r*1.1;
  if (sh == 1) return length(f) - r*0.72;
  if (sh == 2) return min(max(abs(f.x), abs(f.y)*3.0), max(abs(f.x)*3.0, abs(f.y))) - r*0.7;
  if (sh == 3) return max(abs(f.x), abs(f.y)) - r*0.62;
  return abs(f.y) - r*0.5;
}
float screenAt(vec2 P, float cellPx, float ang, float tone, int sh, float aa){
  vec2 q = rot(radians(ang)) * P / cellPx;
  vec2 id = floor(q); vec2 f = fract(q) - 0.5;
  f += (hash2(id) - 0.5) * u_scatter * 0.3;
  float d = dotShape(f, sqrt(clamp(tone,0.,1.)) * u_fill, sh);
  return 1.0 - smoothstep(-aa, aa, d);
}
vec3 sampleCell(vec2 P, float cellPx, float ang){
  vec2 q = rot(radians(ang)) * P / cellPx; vec2 id = floor(q) + 0.5;
  vec2 c = rot(-radians(ang)) * id * cellPx; return texPx(c);
}
void main(){
  vec2 P = gl_FragCoord.xy; float k = scaleK();
  float cellPx = mix(36.0, 3.0, u_size/100.0) * k;
  float aa = 1.2 / cellPx;
  int sh = int(u_shape + 0.5), st = int(u_screen + 0.5);
  vec3 src = tex(v_uv);
  vec3 r;
  if (st == 1){
    vec3 cs = sampleCell(P, cellPx, u_angle);
    vec3 c = contrastC(cs * u_exposure, 1.0 + u_contrast*1.5);
    float K = 1.0 - max(c.r, max(c.g, c.b));
    vec3 cmy = (1.0 - c - K) / max(1.0 - K, 1e-3);
    float dc = screenAt(P, cellPx, u_angle + 15.0, cmy.x, sh, aa);
    float dm = screenAt(P, cellPx, u_angle + 75.0, cmy.y, sh, aa);
    float dy = screenAt(P, cellPx, u_angle, cmy.z, sh, aa);
    float dk = screenAt(P, cellPx, u_angle + 45.0, K, sh, aa);
    r = u_paper;
    r *= mix(vec3(1), vec3(0.0, 0.68, 0.94), dc*0.95);
    r *= mix(vec3(1), vec3(0.92, 0.0, 0.55), dm*0.95);
    r *= mix(vec3(1), vec3(1.0, 0.93, 0.0), dy*0.95);
    r *= mix(vec3(1), u_ink, dk);
  } else {
    vec3 cs = sampleCell(P, cellPx, u_angle);
    vec3 c = contrastC(cs * u_exposure, 1.0 + u_contrast*1.5);
    float tone = st == 2 ? luma(c) : 1.0 - luma(c);
    float d = screenAt(P, cellPx, u_angle, tone, sh, aa);
    if (st == 2){ vec3 dc = clamp(saturateC(c,1.25)*1.2, 0.0, 1.0); r = mix(mix(vec3(0.03), u_paper, u_colorMix), dc, d); }
    else { vec3 inkC = mix(u_ink, cs*0.6, u_colorMix); r = mix(u_paper, inkC, d); }
  }
  r += (hash(P) - 0.5) * u_grain * 0.12;
  r = mix(src, r, u_opacity);
  outColor = vec4(mix(src, clamp(r,0.,1.), u_blend), 1.0);
}` });

def({ id: 'comic-halftone', name: 'Comic Halftone', cat: 'Halftone', desc: 'Pop-art comic print: bold inks, outlines and dots.',
  c: [['dotSize', 'Dot Size', 3, 24, 0.5, 7], ['dotAngle', 'Dot Angle', 0, 90, 1, 45], ['inkOutline', 'Ink Outline', 0, 1, 0.01, 0.68], ['inkDensity', 'Ink Density', 0, 1, 0.01, 0.72], ['punch', 'Color Punch', 0, 1, 0.01, 0.72], ['levels', 'Color Levels', 2, 12, 1, 5], ['shadowCrush', 'Shadow Crush', 0, 1, 0.01, 0.42], ['cmyk', 'CMYK Dots', 0, 1, 0.01, 0.58], ['misReg', 'Mis-Reg', 0, 12, 0.5, 3], ['grain', 'Paper Grain', 0, 1, 0.01, 0.16], ['warmth', 'Paper Warmth', 0, 1, 0.01, 0.34]],
  fs: `void main(){
  vec2 P = gl_FragCoord.xy; float k = scaleK();
  vec2 off = vec2(u_misReg, -u_misReg*0.6) * k / u_resolution;
  vec3 c = vec3(tex(v_uv + off).r, tex(v_uv).g, tex(v_uv - off).b);
  c = saturateC(c, 1.0 + u_punch*1.2);
  c = floor(clamp(c,0.,1.) * u_levels + 0.5) / u_levels;
  float l = luma(c);
  c *= mix(1.0, smoothstep(0.0, 0.35, l), u_shadowCrush);
  float cell = u_dotSize * k;
  vec2 q = rot(radians(u_dotAngle)) * P / cell; vec2 f = fract(q) - 0.5;
  float mid = 1.0 - abs(l - 0.5)*2.0;
  float dotR = sqrt(clamp(1.0 - l, 0.0, 1.0)) * 0.6;
  float d = 1.0 - smoothstep(dotR - 0.06, dotR + 0.06, length(f));
  vec3 paper = mix(vec3(0.98), vec3(1.0, 0.95, 0.84), u_warmth);
  vec3 dotted = mix(c, c * mix(vec3(1.0), vec3(0.15, 0.55, 0.85), 0.5), d * mid * u_cmyk);
  vec3 r = dotted * paper;
  vec2 g = sobel(u_texture, v_uv, 1.5*k);
  float e = smoothstep(0.25 - u_inkOutline*0.2, 0.55 - u_inkOutline*0.3, length(g));
  r = mix(r, vec3(0.05, 0.04, 0.06), e * u_inkDensity);
  r *= 1.0 - (hash(P) * 0.5 + vnoise(P*0.05)*0.5) * u_grain * 0.25;
  outColor = vec4(clamp(r,0.,1.), 1.0);
}` });

def({ id: 'hive-screen', name: 'Hive Screen', cat: 'Halftone', desc: 'Hexagonal halftone screen in three inks.', isNew: true,
  c: [['size', 'Cell size', 4, 40, 0.5, 10], ['shape', 'Dot', ['Hexagon', 'Circle', 'Ring'], 0], ['dotsFrom', 'Dots from', ['Highlights', 'Shadows'], 0], ['contrast', 'Contrast', 0.5, 2.5, 0.01, 1.2], ['gain', 'Dot gain', 0.5, 1.6, 0.01, 1], ['ink', 'Ink low', '#2b55c9'], ['inkMid', 'Ink mid', '#7fa3ef'], ['inkHigh', 'Ink high', '#fbe6e2'], ['paper', 'Paper', '#07090f'], ['color', 'Source colour', 0, 1, 0.01, 0], ['grain', 'Grain', 0, 1, 0.01, 0.35], ['blend', 'Blend', 0, 1, 0.01, 1]],
  fs: `void main(){
  vec2 P = gl_FragCoord.xy; float s = u_size * scaleK();
  vec2 r = vec2(1.0, 1.7320508); vec2 h = r * 0.5;
  vec2 a = mod(P/s, r) - h, b = mod(P/s - h, r) - h;
  vec2 gv = dot(a,a) < dot(b,b) ? a : b;
  vec2 center = P/s - gv;
  vec3 c = texPx(center * s);
  float l = clamp((luma(c) - 0.5) * u_contrast + 0.5, 0.0, 1.0);
  float t = u_dotsFrom > 0.5 ? 1.0 - l : l;
  float rad = sqrt(t) * 0.55 * u_gain;
  int sh = int(u_shape + 0.5);
  float d = sh == 0 ? sdHex(gv, rad) : sh == 1 ? length(gv) - rad : abs(length(gv) - rad*0.75) - rad*0.25;
  float m = 1.0 - smoothstep(-0.04, 0.04, d);
  vec3 ink = ramp3(l, u_ink, u_inkMid, u_inkHigh);
  ink = mix(ink, c, u_color);
  vec3 o = mix(u_paper, ink, m);
  o += (hash(P) - 0.5) * u_grain * 0.1;
  outColor = vec4(mix(tex(v_uv), clamp(o,0.,1.), u_blend), 1.0);
}` });
