// ---------- TEXTURE ----------
def({ id: 'sticker', name: 'Border Frame', cat: 'Texture', desc: 'Sticker-style border around the frame.',
  c: [['border', 'Border', 4, 80, 1, 24], ['radius', 'Corner radius', 0, 1, 0.01, 0], ['saturation', 'Saturation', 0.8, 3, 0.01, 1.5], ['borderColor', 'Border color', '#ffffff']],
  fs: `void main(){ vec2 P = gl_FragCoord.xy; float b = u_border * scaleK(); vec2 half_ = u_resolution*0.5;
  vec2 inner = half_ - b; float r = u_radius * min(inner.x, inner.y) * 0.5;
  vec2 uv = (v_uv - 0.5) * (u_resolution / (u_resolution - 2.0*b)) + 0.5;
  vec3 c = clamp(saturateC(tex(uv), u_saturation), 0.0, 1.0);
  float d = sdRoundBox(P - half_, inner, r);
  float m = 1.0 - smoothstep(-1.0, 1.0, d);
  float shadow = (1.0 - smoothstep(0.0, b*0.6, d)) * 0.18 * (1.0 - m);
  vec3 o = mix(u_borderColor * (1.0 - shadow), c, m);
  outColor = vec4(o, 1.0); }` });

def({ id: 'plastic-wrap', name: 'Plastic Wrap', cat: 'Texture', desc: 'Glossy cling-film highlights.',
  c: [['highlight', 'Highlight', 0, 1, 0.01, 1], ['detail', 'Detail', 0, 1, 0.01, 0.85], ['smoothness', 'Smoothness', 0, 1, 0.01, 0.45], ['color', 'Sheen', '#c8e4ff'], ['blend', 'Blend', 0, 1, 0.01, 1]],
  fs: `void main(){ vec3 src = tex(v_uv); float k = scaleK();
  vec3 b = discBlur(u_texture, v_uv, (2.0 + u_smoothness*12.0)*k);
  vec2 g = sobel(u_texture, v_uv, (2.0 + u_smoothness*8.0)*k) * (0.5 + u_detail*2.0);
  g += (vec2(fbm(v_uv*8.0), fbm(v_uv*8.0 + 3.0)) - 0.5) * 0.6;
  vec3 n = normalize(vec3(-g, 0.35));
  float spec = pow(max(0.0, dot(reflect(vec3(0,0,-1), n), normalize(vec3(-0.3, 0.4, 0.85)))), 18.0);
  float rim = pow(1.0 - n.z, 2.0);
  vec3 c = mix(src, b, 0.15) + u_color * (spec * 1.5 + rim * 0.3) * u_highlight;
  outColor = vec4(mix(src, clamp(c,0.,1.), u_blend), 1.0); }` });

def({ id: 'chrome', name: 'Liquid Chrome', cat: 'Texture', desc: 'Molten reflective chrome from tones.',
  c: [['warp', 'Warp', 0, 1, 0.01, 0.55], ['reflectivity', 'Reflectivity', 0, 1, 0.01, 0.8], ['contrast', 'Band contrast', 0, 1, 0.01, 0.6], ['tint', 'Tint', '#dfe9ff'], ['blend', 'Blend', 0, 1, 0.01, 1]],
  fs: `void main(){ vec3 src = tex(v_uv); float k = scaleK();
  vec3 b = discBlur(u_texture, v_uv, 22.0*k);
  vec2 g = sobel(u_texture, v_uv, 18.0*k);
  float l = luma(b) + (fbm(v_uv*2.5) - 0.5)*u_warp*0.8;
  float t = l*1.7 + dot(g, vec2(0.6, 0.9))*u_warp + v_uv.y*0.9;
  float bands = 0.5 + 0.5*sin(t*TAU);
  bands = mix(bands, smoothstep(0.3, 0.7, bands), u_contrast);
  vec3 env = mix(vec3(0.08, 0.09, 0.12), vec3(1.0), bands);
  env = mix(env, env * vec3(0.95, 0.85, 0.7), smoothstep(0.4, 0.0, v_uv.y) * 0.4);
  vec3 c = mix(src, env * u_tint, u_reflectivity);
  outColor = vec4(mix(src, clamp(c,0.,1.), u_blend), 1.0); }` });

def({ id: 'weave', name: 'Woven', cat: 'Texture', desc: 'Image woven from over-under threads.',
  c: [['thread', 'Thread size', 3, 30, 1, 9], ['gap', 'Gap', 0, 0.5, 0.01, 0.18], ['depth', 'Shading depth', 0, 1, 0.01, 0.55], ['warpTint', 'Warp shift', 0, 1, 0.01, 0.2], ['background', 'Behind threads', '#141118'], ['blend', 'Blend', 0, 1, 0.01, 1]],
  fs: `void main(){ vec2 P = gl_FragCoord.xy; float s = u_thread * scaleK(); vec2 id = floor(P/s); vec2 f = fract(P/s) - 0.5;
  vec3 c = texPx((id + 0.5)*s); vec3 src = tex(v_uv);
  bool over = mod(id.x + id.y, 2.0) < 0.5;
  float hw = 0.5 - u_gap*0.5;
  float inH = step(abs(f.y), hw), inV = step(abs(f.x), hw);
  float useH = over ? inH : (inV > 0.5 ? 0.0 : inH);
  float useV = over ? (inH > 0.5 ? 0.0 : inV) : inV;
  vec3 col = u_background;
  if (useH > 0.5){ float sh = 1.0 - u_depth*0.6*pow(abs(f.y)/hw, 2.0) - u_depth*0.25*smoothstep(0.2, 0.5, abs(f.x)); col = c * sh; }
  if (useV > 0.5){ float sh = 1.0 - u_depth*0.6*pow(abs(f.x)/hw, 2.0) - u_depth*0.25*smoothstep(0.2, 0.5, abs(f.y)); col = mix(c, c*vec3(0.85, 0.9, 1.1), u_warpTint) * sh; }
  outColor = vec4(mix(src, clamp(col,0.,1.), u_blend), 1.0); }` });

def({ id: 'crumple', name: 'Crumpled Paper', cat: 'Texture', desc: 'Printed on crumpled, creased paper.',
  c: [['folds', 'Creases', 2, 40, 1, 18], ['depth', 'Crease depth', 0, 1.5, 0.01, 0.55], ['wrinkles', 'Wrinkles', 0, 1, 0.01, 0.5], ['light', 'Light angle', 0, 360, 1, 125], ['shading', 'Shading', 0, 1.5, 0.01, 0.9], ['cracks', 'Ink cracks', 0, 1, 0.01, 0.4], ['grain', 'Paper grain', 0, 1, 0.01, 0.4], ['seed', 'Seed', 0, 100, 1, 3]],
  motion: { def: 'breathe', swell: [['depth', 0.25]], flow: [['depth', 0.2], ['wrinkles', 0.2]] },
  fs: `float creaseH(vec2 p){ vec4 v = voronoi(p, 1.0); return v.z; }
void main(){ vec2 uv = v_uv; vec2 p = uv * aspectVec() * sqrt(u_folds) * 1.2 + u_seed*1.37;
  float e = 0.004;
  float h0 = creaseH(p) + fbm(p*4.0)*u_wrinkles*0.12;
  float hx = creaseH(p + vec2(e, 0)) + fbm((p + vec2(e,0))*4.0)*u_wrinkles*0.12;
  float hy = creaseH(p + vec2(0, e)) + fbm((p + vec2(0,e))*4.0)*u_wrinkles*0.12;
  vec2 g = vec2(hx - h0, hy - h0) / e;
  vec3 n = normalize(vec3(-g * u_depth * 0.35, 1.0));
  vec3 L = normalize(vec3(cos(radians(u_light)), sin(radians(u_light)), 0.9));
  float diff = dot(n, L);
  vec3 c = tex(uv + g * u_depth * 0.0008);
  c *= mix(1.0, 0.55 + diff*0.65, u_shading);
  float crease = 1.0 - smoothstep(0.0, 0.025, h0);
  c = mix(c, mix(c, vec3(0.95), 0.6), crease * u_cracks * step(luma(c), 0.6));
  c += (hash(gl_FragCoord.xy) - 0.5) * u_grain * 0.08;
  outColor = vec4(clamp(c,0.,1.), 1.0); }` });

def({ id: 'meander', name: 'Meander', cat: 'Texture', desc: 'Truchet arcs that trace your image.',
  c: [['size', 'Tile size', 6, 80, 0.5, 8], ['style', 'Tiles', ['Arcs', 'Diagonals', 'Arcs + Dots'], 0], ['weight', 'Line weight', 0.05, 0.6, 0.01, 0.28], ['tone', 'Weight from tone', 0, 1, 0.01, 0.7], ['low', 'Shadow colour', '#5b21b6'], ['high', 'Light colour', '#d8b4fe'], ['sourceColor', 'Source colour', 0, 1, 0.01, 0], ['glow', 'Glow', 0, 2, 0.01, 0.7], ['background', 'Background', '#0c0618'], ['blend', 'Blend', 0, 1, 0.01, 1]],
  fs: `void main(){ vec2 P = gl_FragCoord.xy; float s = u_size * scaleK() * 1.5; vec2 id = floor(P/s); vec2 f = fract(P/s);
  vec3 c = texPx((id + 0.5)*s); float l = luma(c); vec3 src = tex(v_uv);
  if (hash(id) > 0.5) f.x = 1.0 - f.x;
  int st = int(u_style + 0.5); float d;
  if (st == 1) d = abs(f.x - f.y) * 0.7071;
  else d = min(abs(length(f) - 0.5), abs(length(f - 1.0) - 0.5));
  float w = u_weight * mix(1.0, l*1.6, u_tone) * 0.5;
  float m = 1.0 - smoothstep(w - 0.04, w + 0.02, d);
  if (st == 2) m = max(m, 1.0 - smoothstep(w*0.6, w*0.6 + 0.04, min(length(f - vec2(1.0, 0.0)), length(f - vec2(0.0, 1.0)))));
  vec3 col = mix(mix(u_low, u_high, l), c, u_sourceColor);
  float glow = exp(-max(d - w, 0.0) * 14.0) * u_glow * 0.35;
  vec3 r = u_background + col * (m + glow);
  outColor = vec4(mix(src, clamp(r,0.,1.), u_blend), 1.0); }` });
