// ---------- COLOR ----------
// Glow helper: pass0 = H blur of prefiltered input, pass1 = V blur, pass2 = combine(base, glowed)
const glowPasses = (sigma, pre, combine) => [
  `vec3 pre(vec3 c){ ${pre} }
void main(){ float s = max(${sigma}, 0.5); float stride = max(1.0, s/5.0); vec3 acc = vec3(0); float ws = 0.0;
  for (int i=-16;i<=16;i++){ float x = float(i)*stride; float w = exp(-0.5*x*x/(s*s)); acc += pre(texture(u_texture, v_uv + vec2(x,0)/u_resolution).rgb)*w; ws += w; }
  outColor = vec4(acc/ws, 1.0); }`,
  `void main(){ outColor = vec4(gaussAxis(u_texture, v_uv, vec2(0,1), max(${sigma}, 0.5)), 1.0); }`,
  `void main(){ vec3 base = texIn(v_uv); vec3 glow = tex(v_uv); vec3 c = base; ${combine} outColor = vec4(clamp(c,0.,1.), 1.0); }`];

def({ id: 'noir', name: 'Noir', cat: 'Color', desc: 'High-contrast black and white film noir.',
  c: [['contrast', 'Contrast', 0, 1, 0.01, 0.6], ['grain', 'Grain', 0, 0.4, 0.01, 0.2], ['vignette', 'Vignette', 0, 1, 0.01, 0.6], ['lift', 'Lift', 0, 0.25, 0.01, 0.04]],
  fs: `void main(){ vec3 c = tex(v_uv); float l = dot(c, vec3(0.25, 0.65, 0.1));
  l = smoothstep(0.0, 1.0, clamp((l - 0.5)*(1.0 + u_contrast*1.8) + 0.5, 0.0, 1.0));
  l = u_lift + l*(1.0 - u_lift);
  l *= mix(1.0, smoothstep(0.95, 0.25, length(v_uv - 0.5)), u_vignette);
  l += (hash(gl_FragCoord.xy + fract(u_time)*31.0) - 0.5) * u_grain;
  outColor = vec4(vec3(clamp(l,0.,1.)), 1.0); }` });

def({ id: 'posterize', name: 'Posterize', cat: 'Color', desc: 'Reduce tones to flat bands of colour.',
  c: [['levels', 'Levels', 2, 16, 1, 5], ['smooth', 'Smooth', 0, 1, 0.01, 0], ['channels', 'Channels', ['RGB', 'Luminance', 'Red', 'Green', 'Blue'], 0], ['saturation', 'Saturation', 0, 2, 0.01, 1], ['dither', 'Dither', 0, 1, 0.01, 0], ['strength', 'Blend', 0, 1, 0.01, 1]],
  fs: `vec3 q(vec3 x, float n){ vec3 s = x*n; vec3 f = fract(s); vec3 b = floor(s); vec3 sm = smoothstep(0.5 - u_smooth*0.5, 0.5 + u_smooth*0.5, f); return (b + mix(step(0.5,f), sm, step(0.001,u_smooth))) / n; }
void main(){ vec3 src = tex(v_uv); vec3 c = src + (bayer4(gl_FragCoord.xy) - 0.5) * u_dither / u_levels;
  float n = u_levels - 1.0; int ch = int(u_channels + 0.5); vec3 r;
  if (ch == 0) r = q(c, n);
  else if (ch == 1){ float l = luma(c); float lq = q(vec3(l), n).x; r = c * (lq / max(l, 1e-3)); }
  else { r = c; if (ch == 2) r.r = q(c,n).r; if (ch == 3) r.g = q(c,n).g; if (ch == 4) r.b = q(c,n).b; }
  r = saturateC(clamp(r,0.,1.), u_saturation);
  outColor = vec4(mix(src, clamp(r,0.,1.), u_strength), 1.0); }` });

def({ id: 'xray', name: 'X-Ray', cat: 'Color', desc: 'Inverted radiograph look.',
  c: [['intensity', 'Intensity', 0, 1, 0.01, 1], ['contrast', 'Contrast', 0.8, 2, 0.01, 1.1]],
  fs: `void main(){ vec3 src = tex(v_uv); float l = 1.0 - luma(src); l = clamp((l - 0.5)*u_contrast + 0.5, 0.0, 1.0);
  vec3 c = mix(vec3(0.0, 0.02, 0.06), vec3(0.75, 0.92, 1.0), pow(l, 1.3)); c += vec3(0.1,0.2,0.3)*pow(l, 4.0);
  outColor = vec4(mix(src, c, u_intensity), 1.0); }` });

def({ id: 'solarize', name: 'Solarize', cat: 'Color', desc: 'Sabattier tone fold: highlights flip into darks.',
  c: [['threshold', 'Fold point', 0.05, 0.95, 0.01, 0.55], ['softness', 'Fold softness', 0.01, 0.5, 0.01, 0.18], ['amount', 'Amount', 0, 1, 0.01, 1], ['perChannel', 'Per channel', 0, 1, 0.01, 0], ['lift', 'Lift', -0.2, 0.4, 0.01, 0], ['blend', 'Blend', 0, 1, 0.01, 1]],
  fs: `vec3 fold(vec3 x){ vec3 m = smoothstep(u_threshold - u_softness, u_threshold + u_softness, x); return mix(x, (1.0 - x) * (u_threshold / max(1.0 - u_threshold, 0.05)), m); }
void main(){ vec3 src = tex(v_uv); float l = luma(src);
  vec3 lumaFold = src * (fold(vec3(l)).x / max(l, 1e-3));
  vec3 r = mix(lumaFold, fold(src), u_perChannel);
  r = mix(src, r, u_amount) + u_lift;
  outColor = vec4(mix(src, clamp(r,0.,1.), u_blend), 1.0); }` });

def({ id: 'cinematic', name: 'Cinematic', cat: 'Color', desc: 'Teal-and-orange film grade.',
  c: [['grain', 'Grain', 0, 0.4, 0.01, 0.14], ['vignette', 'Vignette', 0, 1, 0.01, 0.6], ['contrast', 'Contrast', 0, 1, 0.01, 0.3], ['tint', 'Warm/Cool', -0.5, 0.5, 0.01, 0]],
  fs: `void main(){ vec3 c = tex(v_uv); float l = luma(c);
  vec3 shadowsT = vec3(0.0, 0.35, 0.45), highT = vec3(1.0, 0.62, 0.32);
  vec3 g = mix(shadowsT, highT, smoothstep(0.1, 0.9, l));
  c = mix(c, c * g * 1.7, 0.42);
  c = contrastC(c, 1.0 + u_contrast);
  c += vec3(u_tint, u_tint*0.2, -u_tint) * 0.25;
  c = mix(c, vec3(luma(c)), 0.12);
  c *= mix(1.0, smoothstep(0.95, 0.3, length((v_uv - 0.5)*vec2(1.1, 1.0))), u_vignette);
  c += (hash(gl_FragCoord.xy + fract(u_time)*17.0) - 0.5) * u_grain;
  outColor = vec4(clamp(c,0.,1.), 1.0); }` });

def({ id: 'night-vision', name: 'Night Vision', cat: 'Color', desc: 'Green phosphor goggles with scanlines.',
  c: [['intensity', 'Intensity', 0, 1, 0.01, 1], ['brightness', 'Brightness', 0, 1, 0.01, 0.5], ['noise', 'Noise', 0, 1, 0.01, 0.4], ['scanlines', 'Scanlines', 0, 1, 0.01, 0.6], ['scanSpacing', 'Spacing', 1, 20, 1, 2], ['scanWidth', 'Width', 1, 6, 1, 1]],
  fs: `void main(){ vec3 src = tex(v_uv); float l = luma(src) * (1.0 + u_brightness*2.0);
  l += (hash(gl_FragCoord.xy + fract(u_time*7.0)*91.0) - 0.5) * u_noise * 0.5;
  float sp = (u_scanSpacing + u_scanWidth) * max(1.0, scaleK());
  float line = step(mod(gl_FragCoord.y, sp), u_scanWidth*max(1.0, scaleK()));
  l *= 1.0 - line * u_scanlines * 0.6;
  vec3 c = vec3(0.1, 1.0, 0.25) * l; c += vec3(0.6, 1.0, 0.6) * pow(clamp(l,0.,1.), 6.0) * 0.4;
  c *= smoothstep(0.78, 0.45, length((v_uv - 0.5) * aspectVec() / max(aspectVec().x, 1.0)));
  outColor = vec4(mix(src, clamp(c,0.,1.), u_intensity), 1.0); }` });

def({ id: 'infrared', name: 'Infrared', cat: 'Color', desc: 'Aerochrome infrared: foliage glows pink-white.',
  c: [['intensity', 'Intensity', 0, 1, 0.01, 0.8], ['glow', 'Glow', 0, 1, 0.01, 0.3], ['contrast', 'Contrast', 0.8, 2.2, 0.01, 1.4]],
  fs: `void main(){ vec3 src = tex(v_uv);
  float veg = clamp(src.g * 1.6 - src.r * 0.6 - src.b * 0.4 + luma(src)*0.4, 0.0, 1.0);
  vec3 c = vec3(clamp(src.g * 1.2 + veg*0.6, 0.0, 1.0), src.r * 0.9 + veg*0.25, src.b * 0.7 + veg*0.45);
  c = mix(c, vec3(1.0, 0.85, 0.92), veg * 0.5);
  c = contrastC(c, u_contrast);
  c += max(discBlur(u_texture, v_uv, 10.0*scaleK()).g - 0.4, 0.0) * u_glow * vec3(1.0, 0.8, 0.9);
  outColor = vec4(mix(src, clamp(c,0.,1.), u_intensity), 1.0); }` });

def({ id: 'dreamy-grade', name: 'Dreamy', cat: 'Color', desc: 'Soft pastel haze with gentle glow.',
  c: [['glow', 'Glow', 0, 1, 0.01, 0.6], ['pastel', 'Pastel', 0, 1, 0.01, 0.4], ['blur', 'Blur', 0, 10, 0.1, 3]],
  passes: glowPasses('(u_blur*4.0 + 6.0)*scaleK()', 'return c;', `c = 1.0 - (1.0 - c)*(1.0 - glow*u_glow*0.8); c = mix(c, c*0.75 + 0.28, u_pastel*0.6); c = mix(c, saturateC(c, 0.75), u_pastel*0.5);`) });

def({ id: 'golden-hour', name: 'Golden Hour', cat: 'Color', desc: 'Warm late-afternoon sun with glow.',
  c: [['warmth', 'Warmth', 0, 1, 0.01, 0.7], ['glow', 'Glow', 0, 1, 0.01, 0.4], ['lift', 'Lift', 0, 0.6, 0.01, 0.2]],
  passes: glowPasses('14.0*scaleK()', 'return c*smoothstep(0.35, 0.9, luma(c));', `vec3 warm = vec3(1.0 + u_warmth*0.25, 1.0 + u_warmth*0.05, 1.0 - u_warmth*0.3); c *= warm; c = c + glow * vec3(1.0, 0.7, 0.35) * u_glow * 1.4; c = u_lift*vec3(0.25,0.15,0.05) + c*(1.0 - u_lift*0.3);`) });

def({ id: 'moonlight', name: 'Moonlight', cat: 'Color', desc: 'Cool silvery night grade.',
  c: [['coolness', 'Coolness', 0, 1, 0.01, 0.6], ['tint', 'Moon Tint', '#8fb2ff'], ['desaturate', 'Desaturate', 0, 1, 0.01, 0.55], ['glow', 'Glow', 0, 1, 0.01, 0.3], ['glowSize', 'Glow Size', 0, 1, 0.01, 0.5], ['lift', 'Lift', 0, 0.6, 0.01, 0.2], ['contrast', 'Contrast', -0.5, 1, 0.01, 0.2], ['silver', 'Silver Highlights', 0, 1, 0.01, 0.5], ['vignette', 'Vignette', 0, 1, 0.01, 0.35]],
  passes: glowPasses('(4.0 + u_glowSize*30.0)*scaleK()', 'return c*smoothstep(0.4, 0.9, luma(c));', `c = mix(c, vec3(luma(c)), u_desaturate); c = mix(c, c * u_tint * 1.3, u_coolness); c = contrastC(c, 1.0 + u_contrast); c = u_lift*u_tint*0.25 + c*(1.0 - u_lift*0.4); c += glow * u_tint * u_glow * 1.2; c = mix(c, vec3(0.92, 0.95, 1.0), smoothstep(0.7, 1.0, luma(c))*u_silver*0.5); c *= mix(1.0, smoothstep(0.95, 0.3, length(v_uv - 0.5)), u_vignette);`) });

def({ id: 'neon-grade', name: 'Neon', cat: 'Color', desc: 'Electric saturated colour with neon glow.',
  c: [['saturation', 'Saturation', 1, 4, 0.01, 2], ['glow', 'Glow', 0, 1, 0.01, 0.4], ['shift', 'Hue', -1.05, 1.05, 0.01, 0.35]],
  passes: glowPasses('12.0*scaleK()', 'return saturateC(c, 2.0)*smoothstep(0.25, 0.8, luma(c));', `c = hueShift(c, u_shift/TAU); c = clamp(saturateC(c, u_saturation), 0.0, 1.0); c = contrastC(c, 1.15); c += hueShift(clamp(saturateC(glow, u_saturation),0.,1.), u_shift/TAU) * u_glow * 1.5;`) });

def({ id: 'colorama', name: 'Color Map', cat: 'Color', desc: 'Map tones onto vivid preset gradients.',
  c: [['preset', 'Preset', ['Spectral', 'Fire', 'Ice', 'Infrared', 'Plasma', 'Pastels', 'Campfire', 'Copper', 'Emerald', 'Dusk'], 0], ['blend', 'Blend', 0, 1, 0.01, 0.8], ['phase', 'Phase', 0, 1, 0.01, 0]],
  motion: { def: 'flow', flow: [['phase', 0.5, 6]] },
  fs: `vec3 cm(float t, int p){
  if (p == 0) return rainbow(t*0.85 + 0.6);
  if (p == 1) return ramp4(t, vec3(0.05,0,0), vec3(0.7,0.05,0.0), vec3(1.0,0.55,0.0), vec3(1.0,1.0,0.7));
  if (p == 2) return ramp4(t, vec3(0.0,0.02,0.1), vec3(0.05,0.25,0.6), vec3(0.4,0.8,1.0), vec3(1.0));
  if (p == 3) return ramp4(t, vec3(0.05,0,0.1), vec3(0.8,0.0,0.3), vec3(1.0,0.5,0.2), vec3(1.0,1.0,0.85));
  if (p == 4) return cosPal(t, vec3(0.5), vec3(0.5), vec3(1.0, 1.0, 0.5), vec3(0.8, 0.9, 0.3));
  if (p == 5) return ramp4(t, vec3(0.65,0.75,0.95), vec3(0.95,0.75,0.85), vec3(1.0,0.9,0.7), vec3(0.8,1.0,0.9));
  if (p == 6) return ramp4(t, vec3(0.08,0.02,0.02), vec3(0.6,0.15,0.05), vec3(1.0,0.6,0.15), vec3(1.0,0.92,0.6));
  if (p == 7) return ramp4(t, vec3(0.05,0.03,0.02), vec3(0.45,0.2,0.1), vec3(0.85,0.5,0.3), vec3(1.0,0.85,0.7));
  if (p == 8) return ramp4(t, vec3(0.0,0.05,0.03), vec3(0.0,0.35,0.2), vec3(0.2,0.8,0.5), vec3(0.85,1.0,0.9));
  return ramp4(t, vec3(0.05,0.03,0.15), vec3(0.4,0.15,0.45), vec3(0.95,0.45,0.4), vec3(1.0,0.85,0.55));
}
void main(){ vec3 src = tex(v_uv); float x = luma(src) + u_phase; int p = int(u_preset + 0.5);
  float t = (p == 0 || p == 4) ? fract(x) : 1.0 - abs(1.0 - mod(x, 2.0));
  vec3 c = cm(t, p);
  outColor = vec4(mix(src, c, u_blend), 1.0); }` });

def({ id: 'gradient-map', name: 'Gradient Map', cat: 'Color', desc: 'Four-colour gradient mapped to tones.',
  c: [['shadow', 'Shadows', '#1b1035'], ['lowMid', 'Low mids', '#7b2d6b'], ['highMid', 'High mids', '#e3644f'], ['highlight', 'Highlights', '#ffd9a0'], ['midpoint', 'Midpoint', 0.1, 0.9, 0.01, 0.5], ['contrast', 'Contrast', 0.3, 2.5, 0.01, 1], ['preserveLuma', 'Keep luminance', 0, 1, 0.01, 0], ['blend', 'Blend', 0, 1, 0.01, 1]],
  fs: `void main(){ vec3 src = tex(v_uv); float l = luma(src);
  l = pow(clamp(l,0.,1.), log(0.5)/log(u_midpoint)); l = clamp((l - 0.5)*u_contrast + 0.5, 0.0, 1.0);
  vec3 c = ramp4(l, u_shadow, u_lowMid, u_highMid, u_highlight);
  c = mix(c, c * (luma(src) / max(luma(c), 1e-3)), u_preserveLuma);
  outColor = vec4(mix(src, clamp(c,0.,1.), u_blend), 1.0); }` });

const HEAT_PAL = `vec3 heatPal(float t, int p){
  if (p == 0) return ramp5(t, vec3(0.0), vec3(0.45,0.0,0.05), vec3(0.95,0.2,0.0), vec3(1.0,0.75,0.0), vec3(1.0,1.0,0.85));
  if (p == 1) return ramp4(t, vec3(0.0,0.02,0.08), vec3(0.0,0.25,0.5), vec3(0.1,0.7,0.8), vec3(0.85,1.0,1.0));
  if (p == 2) return ramp5(t, vec3(0.27,0.0,0.33), vec3(0.23,0.32,0.55), vec3(0.13,0.57,0.55), vec3(0.37,0.79,0.38), vec3(0.99,0.91,0.14));
  if (p == 3) return ramp5(t, vec3(0.05,0.03,0.53), vec3(0.49,0.01,0.66), vec3(0.8,0.28,0.47), vec3(0.97,0.59,0.25), vec3(0.94,0.98,0.13));
  if (p == 4) return ramp5(t, vec3(0.0), vec3(0.23,0.06,0.44), vec3(0.71,0.21,0.48), vec3(0.98,0.53,0.38), vec3(0.99,0.99,0.75));
  if (p == 5) return ramp5(t, vec3(0.19,0.07,0.23), vec3(0.11,0.6,0.95), vec3(0.3,0.95,0.4), vec3(0.98,0.6,0.12), vec3(0.48,0.02,0.01));
  return vec3(t);
}`;
def({ id: 'heatmap', name: 'Heatmap', cat: 'Color', desc: 'Data-viz heat palettes from brightness.',
  c: [['intensity', 'Intensity', 0, 1, 0.01, 1], ['palette', 'Palette', ['Fire', 'Ocean', 'Viridis', 'Plasma', 'Magma', 'Turbo', 'Grayscale'], 0], ['contrast', 'Contrast', -1, 1, 0.01, 0.2], ['shift', 'Shift', -0.5, 0.5, 0.01, 0], ['bands', 'Bands', 0, 16, 1, 0], ['smooth', 'Smoothing', 0, 1, 0.01, 0.2], ['reverse', 'Reverse', false]],
  fs: HEAT_PAL + `void main(){ vec3 src = tex(v_uv); vec3 b = u_smooth > 0.01 ? discBlur(u_texture, v_uv, u_smooth*12.0*scaleK()) : src;
  float l = clamp((luma(b) - 0.5)*(1.0 + u_contrast) + 0.5 + u_shift, 0.0, 1.0);
  if (u_bands > 0.5) l = floor(l*u_bands)/max(u_bands - 1.0, 1.0);
  if (u_reverse > 0.5) l = 1.0 - l;
  outColor = vec4(mix(src, heatPal(clamp(l,0.,1.), int(u_palette+0.5)), u_intensity), 1.0); }` });

def({ id: 'thermal-grade', name: 'Thermal Glow', cat: 'Color', desc: 'Thermal camera with sensor bloom.',
  c: [['intensity', 'Intensity', 0, 1, 0.01, 1], ['palette', 'Palette', ['Classic', 'Cool', 'Green', 'Plasma', 'Night Vision', 'Ironbow', 'Rainbow', 'White Hot', 'Black Hot'], 0], ['response', 'Response', ['Linear', 'Sensor'], 1], ['heat', 'Heat', 0, 1, 0.01, 0.76], ['glow', 'Glow', 0, 1, 0.01, 0.62], ['glowSize', 'Glow Size', 0, 1, 0.01, 0.5], ['contrast', 'Contrast', 0, 1, 0.01, 0.58], ['sensor', 'Sensor Blur', 0, 1, 0.01, 0.15], ['grain', 'Grain', 0, 1, 0.01, 0.14]],
  passes: glowPasses('(4.0 + u_glowSize*30.0)*scaleK()', 'return c*smoothstep(0.45, 0.95, luma(c));', `
  vec3 b = u_sensor > 0.01 ? discBlur(u_input, v_uv, u_sensor*10.0*scaleK()) : base;
  float l = luma(b); if (u_response > 0.5){ float warm = clamp(b.r*0.8 + l*0.4 - b.b*0.2, 0.0, 1.0); l = mix(l, warm, 0.6); }
  l = clamp((l - 0.5)*(1.0 + u_contrast*1.5) + 0.5 + (u_heat - 0.5)*0.6, 0.0, 1.0);
  l += luma(glow)*u_glow*0.6; l += (hash(gl_FragCoord.xy + fract(u_time)*13.0) - 0.5)*u_grain*0.12; l = clamp(l, 0.0, 1.0);
  int p = int(u_palette + 0.5); vec3 t;
  if (p == 0) t = ramp5(l, vec3(0.02,0.0,0.15), vec3(0.45,0.0,0.6), vec3(0.95,0.15,0.2), vec3(1.0,0.75,0.0), vec3(1.0,1.0,0.9));
  else if (p == 1) t = ramp4(l, vec3(0.0,0.0,0.1), vec3(0.0,0.3,0.7), vec3(0.3,0.85,1.0), vec3(1.0));
  else if (p == 2) t = ramp4(l, vec3(0.0,0.05,0.0), vec3(0.0,0.4,0.1), vec3(0.4,0.9,0.2), vec3(0.95,1.0,0.8));
  else if (p == 3) t = ramp5(l, vec3(0.05,0.03,0.53), vec3(0.49,0.01,0.66), vec3(0.8,0.28,0.47), vec3(0.97,0.59,0.25), vec3(0.94,0.98,0.13));
  else if (p == 4) t = vec3(0.1, 1.0, 0.3) * l;
  else if (p == 5) t = ramp5(l, vec3(0.0), vec3(0.25,0.0,0.45), vec3(0.85,0.15,0.35), vec3(1.0,0.65,0.0), vec3(1.0,1.0,0.8));
  else if (p == 6) t = rainbow(0.7 - l*0.75);
  else if (p == 7) t = vec3(l); else t = vec3(1.0 - l);
  c = mix(base, t, u_intensity);`) });
