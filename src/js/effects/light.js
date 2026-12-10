// ---------- LIGHT ----------
def({ id: 'light-leak', name: 'Light Leak', cat: 'Light', desc: 'Two coloured film light leaks.',
  c: [['intensity', 'Intensity', 0, 1.5, 0.01, 0.9], ['spread', 'Spread', 0.1, 1.5, 0.01, 0.65], ['color', 'Color', '#ff7520'], ['x', 'X', 0, 1, 0.01, 0.95], ['y', 'Y', 0, 1, 0.01, 0.05], ['intensity2', 'Second intensity', 0, 1.5, 0.01, 0.45], ['spread2', 'Second spread', 0.1, 1.5, 0.01, 0.55], ['color2', 'Second color', '#2050ff'], ['x2', 'Second X', 0, 1, 0.01, 0.05], ['y2', 'Second Y', 0, 1, 0.01, 0.95]],
  handles: [['x', 'y', 'Leak 1'], ['x2', 'y2', 'Leak 2']],
  fs: `vec3 leak(vec2 uv, vec2 at, float spread, vec3 col, float k){ vec2 d = (uv - vec2(at.x, 1.0 - at.y)) * aspectVec(); float f = exp(-dot(d,d) / (spread*spread*0.5)); f *= 0.8 + 0.2*vnoise(uv*3.0 + at*7.0); return col * f * k; }
void main(){ vec3 c = tex(v_uv);
  vec3 L = leak(v_uv, vec2(u_x, u_y), u_spread, u_color, u_intensity) + leak(v_uv, vec2(u_x2, u_y2), u_spread2, u_color2, u_intensity2);
  c = 1.0 - (1.0 - c) * (1.0 - clamp(L, 0.0, 1.0)); c += L * 0.15;
  outColor = vec4(clamp(c,0.,1.), 1.0); }` });

def({ id: 'dreamy-aura', name: 'Dreamy Aura', cat: 'Light', desc: 'Saturated soft-focus glow.',
  c: [['blurType', 'Blur Type', ['Gaussian', 'Ghost'], 0], ['blur', 'Blur', 1, 60, 1, 18], ['intensity', 'Intensity', 0, 1, 0.01, 0.6], ['saturate', 'Saturation', 100, 400, 1, 180]],
  passes: [
`void main(){ float s = u_blur*scaleK(); outColor = vec4(u_blurType > 0.5 ? tex(v_uv) : gaussAxis(u_texture, v_uv, vec2(1,0), s), 1.0); }`,
`void main(){ float s = u_blur*scaleK(); vec3 g; if (u_blurType > 0.5){ g = vec3(0); for(int i=0;i<8;i++){ float a = float(i)*0.785; g += texture(u_texture, v_uv + vec2(cos(a),sin(a))*s/u_resolution).rgb; } g /= 8.0; } else g = gaussAxis(u_texture, v_uv, vec2(0,1), s); outColor = vec4(g, 1.0); }`,
`void main(){ vec3 base = texIn(v_uv); vec3 g = clamp(saturateC(tex(v_uv), u_saturate/100.0), 0.0, 1.0); vec3 sc = 1.0 - (1.0 - base)*(1.0 - g); outColor = vec4(mix(base, sc, u_intensity), 1.0); }`] });

def({ id: 'bokeh', name: 'Bokeh', cat: 'Light', desc: 'Lens blur with glowing hexagonal highlights.',
  c: [['radius', 'Aperture size', 1, 48, 0.5, 10], ['threshold', 'Highlight threshold', 0, 1, 0.01, 0.62], ['boost', 'Highlight boost', 0, 6, 0.05, 2.4], ['rotation', 'Aperture angle', 0, 2.094, 0.01, 0.52], ['blend', 'Blend', 0, 1, 0.01, 1]],
  passes: [
`void main(){ vec3 c = tex(v_uv); float l = luma(c); float h = smoothstep(u_threshold, u_threshold + 0.15, l); outColor = vec4(c * (1.0 + h*u_boost) / (1.0 + u_boost), 1.0); }`,
`float hexMask(vec2 p){ p = rot(u_rotation) * p; p = abs(p); return max(p.x*0.866 + p.y*0.5, p.y); }
void main(){ float R = u_radius * scaleK(); vec3 acc = vec3(0); float n = 0.0;
  for (int j=-6;j<=6;j++) for (int i=-6;i<=6;i++){ vec2 o = vec2(float(i), float(j)) / 6.0; if (hexMask(o) > 1.0) continue; acc += texture(u_texture, v_uv + o*R/u_resolution).rgb; n += 1.0; }
  vec3 b = acc / n * (1.0 + u_boost);
  b = b / (1.0 + max(luma(b) - 1.0, 0.0)*0.5);
  outColor = vec4(mix(texIn(v_uv), clamp(b,0.,1.), u_blend), 1.0); }`] });

def({ id: 'orton', name: 'Orton Effect', cat: 'Light', desc: 'Glowing, painterly landscape look.',
  c: [['blurType', 'Blur Type', ['Gaussian', 'Ghost'], 0], ['blur', 'Blur', 2, 100, 1, 40], ['brightness', 'Brightness', 0, 1, 0.01, 1], ['saturation', 'Saturation', 0, 1.5, 0.01, 0.6], ['blend', 'Blend', 0, 1, 0.01, 1]],
  passes: [
`void main(){ float s = u_blur*0.5*scaleK(); outColor = vec4(u_blurType > 0.5 ? tex(v_uv) : gaussAxis(u_texture, v_uv, vec2(1,0), s), 1.0); }`,
`void main(){ float s = u_blur*0.5*scaleK(); vec3 g; if (u_blurType > 0.5){ g = vec3(0); for(int i=0;i<8;i++){ float a = float(i)*0.785; g += texture(u_texture, v_uv + vec2(cos(a),sin(a))*s/u_resolution).rgb; } g /= 8.0; } else g = gaussAxis(u_texture, v_uv, vec2(0,1), s); outColor = vec4(g, 1.0); }`,
`void main(){ vec3 base = texIn(v_uv); vec3 bright = clamp(base * (1.0 + u_brightness*0.6), 0.0, 1.0); vec3 g = tex(v_uv) * (1.0 + u_brightness*0.5);
  vec3 c = 1.0 - (1.0 - bright)*(1.0 - g); c = c * mix(vec3(1.0), g*1.4, 0.35); c = clamp(saturateC(c, 1.0 + u_saturation), 0.0, 1.0);
  outColor = vec4(mix(base, c, u_blend), 1.0); }`] });

def({ id: 'lens-flare', name: 'Lens Flare', cat: 'Light', desc: 'Sun flare with ghosts and anamorphic streak.',
  c: [['intensity', 'Intensity', 0, 2, 0.01, 0.9], ['x', 'X', 0, 1, 0.01, 0.82], ['y', 'Y', 0, 1, 0.01, 0.18], ['ghosts', 'Ghost chain', 0, 1, 0.01, 0.6], ['streak', 'Anamorphic streak', 0, 1, 0.01, 0.55], ['haloColor', 'Halo color', '#bcd9ff'], ['coreColor', 'Core color', '#fff3d6']],
  handles: [['x', 'y', 'Flare']],
  fs: `void main(){ vec3 c = tex(v_uv); vec2 asp = aspectVec();
  vec2 L = vec2(u_x, 1.0 - u_y); vec2 p = (v_uv - L) * asp; float d = length(p);
  vec3 f = u_coreColor * (exp(-d*18.0)*1.4 + exp(-d*4.0)*0.35);
  f += u_haloColor * smoothstep(0.03, 0.0, abs(d - 0.22)) * 0.25;
  f += u_coreColor * exp(-abs(p.y)*90.0) * exp(-abs(p.x)*1.5) * u_streak * 1.2;
  vec2 axis = (vec2(0.5) - L);
  for (int i = 1; i <= 6; i++){ float t = float(i)*0.38 - 0.2; vec2 gp = (v_uv - (L + axis*t*2.0)) * asp; float r = 0.02 + 0.03*hash1(float(i)); float g = smoothstep(r, r*0.6, length(gp)); vec3 gc = rainbow(float(i)*0.17 + 0.1)*0.5 + u_haloColor*0.5; f += gc * g * 0.22 * u_ghosts; }
  vec3 o = 1.0 - (1.0 - c)*(1.0 - clamp(f*u_intensity, 0.0, 1.0));
  outColor = vec4(o, 1.0); }` });

def({ id: 'halation', name: 'Halation', cat: 'Light', desc: 'Film halation: red glow around highlights.',
  c: [['threshold', 'Highlight threshold', 0.1, 1, 0.01, 0.62], ['knee', 'Softness', 0, 1, 0.01, 0.25], ['spread', 'Spread', 2, 80, 0.5, 22], ['strength', 'Strength', 0, 3, 0.01, 1], ['warmth', 'Warmth', 0, 1, 0.01, 0.85], ['channelBias', 'Red bleed', 0, 1, 0.01, 0.7], ['tint', 'Halo colour', '#ff4b1f'], ['core', 'Core glow', 0, 1, 0.01, 0.25], ['blend', 'Blend', 0, 1, 0.01, 1]],
  passes: glowPasses('u_spread*0.5*scaleK()', 'float l = luma(c); return c*smoothstep(u_threshold - u_knee*0.3, u_threshold + u_knee*0.3 + 0.01, l);', `
  vec3 halo = mix(vec3(luma(glow)), glow, 1.0 - u_channelBias) * mix(vec3(1.0), u_tint * 1.6, u_warmth);
  halo.r += glow.r * u_channelBias * 0.6;
  vec3 h = base + halo * u_strength * (1.0 - luma(base)*0.5);
  h += glow * u_core * 0.6;
  c = mix(base, h, u_blend);`) });

def({ id: 'holographic-foil', name: 'Holographic Foil', cat: 'Light', desc: 'Iridescent rainbow foil sheen.',
  c: [['intensity', 'Intensity', 0, 1, 0.01, 0.7], ['frequency', 'Frequency', 0.1, 1, 0.01, 0.5], ['angle', 'Angle', 0, 6.283, 0.01, 0.785], ['shift', 'Hue shift', 0, 1, 0.01, 0], ['blend', 'Blend', 0, 1, 0.01, 0.8]],
  motion: { def: 'flow', swell: [['angle', 0.12]], flow: [['shift', 0.5, 8]] },
  fs: `void main(){ vec3 src = tex(v_uv); float l = luma(src);
  vec2 dir = vec2(cos(u_angle), sin(u_angle));
  float t = dot((v_uv - 0.5)*aspectVec(), dir) * (2.0 + u_frequency*10.0) + l*2.5 + fbm(v_uv*4.0)*1.2 + u_shift;
  vec3 holo = rainbow(t);
  holo = mix(holo, vec3(1.0), pow(max(0.0, sin(t*TAU*0.5)), 12.0) * 0.6);
  vec3 c = mix(src, src*0.5 + holo*0.75*(0.4 + l), u_intensity);
  c = 1.0 - (1.0 - c)*(1.0 - holo*0.15*u_intensity);
  outColor = vec4(mix(src, clamp(c,0.,1.), u_blend), 1.0); }` });

def({ id: 'aurora', name: 'Aurora', cat: 'Light', desc: 'Northern lights dancing over the scene.',
  c: [['intensity', 'Intensity', 0, 2, 0.01, 1], ['night', 'Night', 0, 1, 0.01, 0.55], ['height', 'Height', 0, 1, 0.01, 0.72], ['scale', 'Scale', 0.3, 3, 0.01, 1.2], ['speed', 'Speed', 0, 2, 0.01, 0.3], ['rays', 'Rays', 0, 1, 0.01, 0.6], ['color1', 'Low colour', '#3dffa8'], ['color2', 'Mid colour', '#2fb7ff'], ['color3', 'High colour', '#c04dff']],
  motion: { def: 'flow', swell: [['intensity', 0.25]], clock: true },
  fs: `void main(){ vec3 src = tex(v_uv); vec2 uv = v_uv; float t = (u_clock + 2.0) * u_speed;
  vec3 night = src * mix(vec3(1.0), vec3(0.18, 0.22, 0.38), u_night * smoothstep(0.0, 0.9, uv.y + 0.3));
  vec3 acc = vec3(0);
  for (int i = 0; i < 3; i++){
    float fi = float(i);
    float x = uv.x * u_scale * (1.2 + fi*0.4) + fi*3.1;
    float curve = u_height - 0.12*fi + 0.12*sin(x*2.1 + t*0.7 + fi) + 0.06*fbm(vec2(x*1.5, t*0.3 + fi));
    float dy = uv.y - curve;
    float curtain = smoothstep(0.0, 0.03, dy) * exp(-dy * (6.0 - fi)) ;
    float ray = mix(1.0, 0.4 + 0.9*pow(vnoise(vec2(x*18.0, t*0.6 + fi*5.0)), 2.0), u_rays);
    vec3 col = ramp3(clamp(dy*2.5, 0.0, 1.0), u_color1, u_color2, u_color3);
    acc += col * curtain * ray * (0.55 - fi*0.12);
  }
  vec3 c = night + acc * u_intensity;
  outColor = vec4(clamp(c,0.,1.), 1.0); }` });

def({ id: 'prism', name: 'Prism Light', cat: 'Light', desc: 'A beam of light split into a rainbow fan.',
  c: [['centerX', 'Center X', 0, 1, 0.01, 0.4], ['centerY', 'Center Y', 0, 1, 0.01, 0.55], ['angle', 'Beam angle', -180, 180, 1, -12], ['spread', 'Spread', 2, 70, 1, 22], ['intensity', 'Intensity', 0, 2, 0.01, 1], ['width', 'Beam width', 0.002, 0.05, 0.001, 0.012], ['darken', 'Darken backdrop', 0, 1, 0.01, 0.45], ['glow', 'Glow', 0, 1, 0.01, 0.6]],
  handles: [['centerX', 'centerY', 'Prism point']],
  motion: { def: 'flow', swell: [['spread', 0.18]], flow: [['angle', 0.08]] },
  fs: `void main(){ vec3 src = tex(v_uv); vec2 asp = aspectVec();
  vec2 C = vec2(u_centerX, 1.0 - u_centerY); vec2 p = (v_uv - C) * asp;
  float a0 = radians(u_angle);
  // incoming white beam from the opposite side
  vec2 din = vec2(cos(a0), sin(a0));
  float along = dot(p, -din); float perp = abs(dot(p, vec2(-din.y, din.x)));
  float beamIn = step(0.0, along) * exp(-perp*perp/(u_width*u_width)) ;
  float ang = atan(p.y, p.x) - a0; ang = atan(sin(ang), cos(ang));
  float sp = radians(u_spread) * 0.5;
  float inFan = smoothstep(sp, sp - 0.02, abs(ang)) * step(0.0, dot(p, din));
  float t = clamp(ang / (2.0*sp) + 0.5, 0.0, 1.0);
  vec3 spec = rainbow(0.85 - t*0.8);
  float fall = exp(-length(p)*1.2);
  vec3 c = src * (1.0 - u_darken*0.8);
  c += spec * inFan * (0.35 + 0.65*fall) * u_intensity;
  c += vec3(1.0) * beamIn * u_intensity * 1.2;
  c += vec3(1.0, 0.97, 0.9) * exp(-length(p)*25.0) * u_glow * 1.5;
  c += spec * inFan * u_glow * 0.25 * fall;
  outColor = vec4(clamp(c,0.,1.), 1.0); }` });

def({ id: 'starburst', name: 'Sparkle', cat: 'Light', desc: 'Star filter sparkles on the brightest highlights.',
  c: [['count', 'Number of Stars', 1, 100, 1, 40], ['length', 'Length', 10, 200, 1, 60], ['spikes', 'Spikes', 4, 8, 1, 4], ['angle', 'Angle', 0, 90, 1, 0], ['intensity', 'Intensity', 0.1, 1, 0.01, 0.7], ['randomOpacity', 'Opacity Variance', 0, 1, 0.01, 0.4], ['sizeVariance', 'Size Variance', 0, 1, 0.01, 0.5], ['twinkle', 'Angle Variance', 0, 1, 0.01, 0.35], ['color', 'Color Tint', 0, 1, 0.01, 0.35], ['glow', 'Glow', 0, 1, 0.01, 0.6]],
  motion: { def: 'breathe', swell: [['length', 0.2]], flow: [['angle', 0.2]] },
  fs: `void main(){ vec3 src = tex(v_uv); vec2 P = gl_FragCoord.xy; float k = scaleK();
  vec3 acc = vec3(0); int N = int(u_count + 0.5);
  for (int i = 0; i < 100; i++){
    if (i >= N) break;
    float fi = float(i);
    // pick the brightest of 6 random candidates so stars sit on highlights
    vec2 best = vec2(0.5); float bl = -1.0;
    for (int j = 0; j < 6; j++){ vec2 cand = hash2(vec2(fi*7.1, float(j)*3.3 + 1.0)); float l = luma(tex(cand)); if (l > bl){ bl = l; best = cand; } }
    vec2 sp = best * u_resolution;
    vec3 sc = tex(best);
    float h1 = hash1(fi*1.7 + 3.0), h2 = hash1(fi*2.9 + 5.0);
    float len = u_length * k * (1.0 - u_sizeVariance * h1) * smoothstep(0.35, 0.9, bl);
    float op = 1.0 - u_randomOpacity * h2;
    float a = radians(u_angle) + (h1 - 0.5) * u_twinkle * 1.2;
    vec2 d = P - sp; float r = length(d);
    if (r > len * 1.1 + 8.0) continue;
    float spokes = 0.0; float n = u_spikes;
    for (int s = 0; s < 4; s++){
      if (float(s) >= n*0.5) break;
      float ang = a + float(s) * PI / (n*0.5);
      vec2 dir = vec2(cos(ang), sin(ang));
      float along = abs(dot(d, dir)); float perp = abs(dot(d, vec2(-dir.y, dir.x)));
      float w = 1.0 + len*0.012;
      spokes += exp(-perp*perp/(w*w)) * pow(max(0.0, 1.0 - along/len), 2.0);
    }
    float core = exp(-r*r/(len*len*0.004 + 1.0)) * 1.5 + exp(-r/(len*0.12+1.0)) * u_glow * 0.5;
    vec3 col = mix(vec3(1.0), clamp(sc*1.5, 0.0, 1.0), u_color);
    acc += col * (spokes + core) * op;
  }
  vec3 c = src + acc * u_intensity;
  outColor = vec4(clamp(c,0.,1.), 1.0); }` });

def({ id: 'starlace', name: 'Starlace', cat: 'Light', desc: 'Constellations of light traced over highlights.',
  c: [['spacing', 'Node spacing', 8, 80, 1, 24], ['density', 'Density', 0, 1, 0.01, 0.7], ['nodeSize', 'Node size', 0.5, 5, 0.1, 1.6], ['lines', 'Lines', 0, 1, 0.01, 0.7], ['reach', 'Reach', 1, 2.8, 0.01, 1.8], ['glow', 'Glow', 0, 2, 0.01, 0.8], ['soften', 'Soften', 0, 40, 1, 14], ['dim', 'Dim backdrop', 0, 1, 0.01, 0.2], ['tint', 'Light colour', '#ffe3ec'], ['tintAmount', 'Tint', 0, 1, 0.01, 0.35], ['blend', 'Blend', 0, 1, 0.01, 1]],
  fs: `vec2 node(vec2 id){ return id + 0.5 + (hash2(id) - 0.5) * 0.8; }
float alive(vec2 id, float s){ vec3 c = texPx(node(id)*s); return step(0.42, luma(c)) * step(hash(id+7.0), u_density*0.55); }
void main(){ vec3 src = tex(v_uv); float s = u_spacing * scaleK(); vec2 P = gl_FragCoord.xy / s; vec2 id = floor(P);
  vec3 base = u_soften > 0.5 ? discBlur(u_texture, v_uv, u_soften*scaleK()) : src;
  base *= 1.0 - u_dim;
  float light = 0.0; float lineL = 0.0;
  for (int j=-2;j<=2;j++) for (int i=-2;i<=2;i++){
    vec2 a = id + vec2(i,j); if (alive(a, s) < 0.5) continue; vec2 pa = node(a);
    float r = length(P - pa); float ns = u_nodeSize * 0.04;
    light += exp(-r*r/(ns*ns)) + exp(-r*6.0) * u_glow * 0.25;
    for (int q = 0; q < 4; q++){
      vec2 o = q==0 ? vec2(1,0) : q==1 ? vec2(0,1) : q==2 ? vec2(1,1) : vec2(2,1);
      vec2 b = a + o; if (alive(b, s) < 0.5) continue; vec2 pb = node(b);
      if (length(pb - pa) > u_reach) continue;
      float d = sdSeg(P, pa, pb); lineL += exp(-d*d*2500.0) * u_lines * 0.5;
    }
  }
  vec3 col = mix(vec3(1.0), u_tint, u_tintAmount);
  vec3 c = base + col * (light + lineL) * (0.6 + u_glow*0.5);
  outColor = vec4(mix(src, clamp(c,0.,1.), u_blend), 1.0); }` });

def({ id: 'caustics', name: 'Caustics', cat: 'Light', desc: 'Rippling underwater light and refraction.',
  c: [['refraction', 'Refraction', 0, 2, 0.01, 0.6], ['caustics', 'Caustic light', 0, 2, 0.01, 0.8], ['scale', 'Ripple scale', 1, 15, 0.1, 5], ['speed', 'Speed', 0, 2, 0.01, 0.6], ['tint', 'Water colour', '#5fc4dc'], ['depth', 'Water depth', 0, 1, 0.01, 0.35], ['glints', 'Sun glints', 0, 1, 0.01, 0.5], ['blend', 'Blend', 0, 1, 0.01, 1]],
  motion: { def: 'flow', swell: [['caustics', 0.25]], clock: true },
  fs: `void main(){ vec3 src = tex(v_uv); float t = (u_clock + 1.0) * u_speed * 1.5;
  vec2 q = v_uv * aspectVec() * u_scale;
  vec2 n = vec2(vnoise(q*1.3 + t*0.4) - 0.5, vnoise(q*1.3 + 17.0 - t*0.35) - 0.5);
  vec3 c = tex(v_uv + n * u_refraction * 0.03);
  c = mix(c, c * u_tint * 1.2, u_depth);
  vec2 w = q*0.9 + n*1.5;
  float k1 = pow(1.0 - clamp(voronoi(w + vec2(t*0.15, t*0.1), 1.0).z * 5.0, 0.0, 1.0), 3.0);
  float k2 = pow(1.0 - clamp(voronoi(w*1.7 - vec2(t*0.12, -t*0.17) + 9.0, 1.0).z * 6.0, 0.0, 1.0), 3.0);
  c += vec3(0.85, 0.97, 1.0) * (k1*0.7 + k2*0.45) * u_caustics * 0.7;
  float gl = pow(max(0.0, sin(dot(q, vec2(3.1, 2.3))*4.0 + t*3.0)*vnoise(q*5.0 - t)), 12.0) * 2.5;
  c += gl * u_glints;
  outColor = vec4(mix(src, clamp(c,0.,1.), u_blend), 1.0); }` });

def({ id: 'lenticular', name: 'Lenticular', cat: 'Light', desc: 'Ribbed 3D lens card that flips between two images.',
  c: [['image', 'Second image', 'image'], ['tilt', 'Tilt', -1, 1, 0.01, -0.3], ['pitch', 'Lens pitch', 3, 40, 0.5, 10], ['parallax', 'Parallax', 0, 1, 0.01, 0.5], ['ridges', 'Ridges', 0, 1, 0.01, 0.45], ['sheen', 'Sheen', 0, 1, 0.01, 0.6], ['rainbow', 'Rainbow', 0, 1, 0.01, 0.5], ['glitter', 'Glitter', 0, 1, 0.01, 0.4]],
  motion: { def: 'flow', swell: [['tilt', 0.4]], flow: [['tilt', 0.3]] },
  fs: `void main(){ float pitch = u_pitch * scaleK(); float x = gl_FragCoord.x / pitch; float f = fract(x);
  float view = clamp(u_tilt*0.5 + 0.5, 0.0, 1.0);
  vec2 shift = vec2(u_tilt * u_parallax * 0.02, 0.0);
  vec3 a = tex(v_uv + shift);
  vec3 b = u_imageLoaded > 0.5 ? texture(u_image, v_uv - shift).rgb : hueShift(tex(v_uv - shift).bgr, 0.15);
  float pick = smoothstep(view - 0.15, view + 0.15, f);
  vec3 c = mix(b, a, pick);
  float lens = sin(f * PI);
  c *= 1.0 - u_ridges * 0.35 * (1.0 - lens);
  float band = exp(-pow((v_uv.x + v_uv.y*0.3 - 0.65 - u_tilt*0.5)*4.0, 2.0));
  c += vec3(1.0) * band * u_sheen * 0.35 * lens;
  c += rainbow(f + u_tilt + v_uv.y) * u_rainbow * 0.12 * band;
  c += step(0.995 - u_glitter*0.01, hash(floor(gl_FragCoord.xy/2.0))) * u_glitter * (0.5 + 0.5*sin(u_tilt*20.0 + hash(floor(gl_FragCoord.xy))*30.0));
  outColor = vec4(clamp(c,0.,1.), 1.0); }` });
