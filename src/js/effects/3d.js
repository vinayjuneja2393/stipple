// ---------- 3D ----------
// Oblique extrusion: columns on a grid rise toward +dir by height*extr; frontmost hit wins.
const OBLIQUE = `
vec4 oblique(vec2 P, float s, float extr, float gap, out vec2 cellOut, out float faceOut){
  // returns rgb of the source cell + face code in w (0 top,1 side A,2 side B,-1 none)
  vec2 dir = normalize(vec2(1.0, 1.25));
  float maxT = extr * 1.05; float stepL = s * 0.25;
  vec4 hit = vec4(0.0, 0.0, 0.0, -1.0); faceOut = -1.0; cellOut = vec2(0);
  for (int i = 0; i < 64; i++){
    float t = float(i) * stepL; if (t > maxT + s) break;
    vec2 Q = P - dir * t;
    vec2 id = floor(Q / s); vec2 f = fract(Q / s);
    vec3 c = texPx((id + 0.5) * s); float h = luma(c) * extr;
    // top face: offset by full height
    vec2 Qt = P - dir * h; vec2 idt = floor(Qt / s);
    if (idt == id){ vec2 ft = fract(Qt/s); if (min(min(ft.x, ft.y), min(1.0-ft.x, 1.0-ft.y)) > gap*0.5){ hit = vec4(c, 0.0); cellOut = id; } }
    else if (t <= h && min(f.x, f.y) > gap*0.5 && max(f.x, f.y) < 1.0 - gap*0.5 + 1.0){ float face = f.x > f.y ? 1.0 : 2.0; if (hit.w < 0.0 || t > 0.0){ hit = vec4(c, face); cellOut = id; } }
  }
  faceOut = hit.w; return hit;
}`;
def({ id: 'voxel', name: 'Voxel', cat: '3D', desc: 'Your image extruded into 3D blocks.',
  c: [['size', 'Size', 1, 100, 1, 50], ['height', 'Extrusion', 0, 3, 0.01, 1.2], ['fill', 'Fill', 0, 1, 0.01, 1], ['exposure', 'Exposure', 0, 2, 0.01, 1], ['color', 'Source color', 0, 1, 0.01, 1], ['background', 'Background', '#000000'], ['photo', 'Show photo', 0, 1, 0.01, 0], ['blend', 'Blend', 0, 1, 0.01, 1]],
  motion: { def: 'breathe', swell: [['height', 0.2]] },
  fs: OBLIQUE + `void main(){ vec3 src = tex(v_uv); float s = mix(44.0, 7.0, u_size/100.0) * scaleK() + 2.0;
  vec2 cell; float face; vec4 h = oblique(gl_FragCoord.xy, s, u_height * s * 1.6, 1.0 - u_fill*0.9 + 0.0, cell, face);
  vec3 bg = mix(u_background, src, u_photo);
  vec3 c = clamp(mix(vec3(luma(h.rgb)), h.rgb, u_color) * u_exposure, 0.0, 1.0);
  vec3 r = face < -0.5 ? bg : face < 0.5 ? c * 1.08 : face < 1.5 ? c * 0.62 : c * 0.4;
  outColor = vec4(mix(src, r, u_blend), 1.0); }` });

def({ id: 'voxel-relief', name: 'Voxel Relief', cat: '3D', desc: 'Lit voxel relief sculpture.',
  c: [['size', 'Voxel size', 6, 48, 1, 20], ['depth', 'Extrusion', 0, 260, 2, 90], ['lightSide', 'Side shading', 0, 1, 0.01, 0.5], ['gap', 'Gap', 0, 0.4, 0.01, 0.14], ['ambient', 'Ambient', 0, 1, 0.01, 0.5], ['background', 'Background', '#0b0d14'], ['blend', 'Blend', 0, 1, 0.01, 1]],
  motion: { def: 'breathe', swell: [['depth', 0.25]] },
  fs: OBLIQUE + `void main(){ vec3 src = tex(v_uv); float s = u_size * scaleK();
  vec2 cell; float face; vec4 h = oblique(gl_FragCoord.xy, s, u_depth * scaleK() * 0.6, u_gap, cell, face);
  vec3 c = h.rgb * (0.6 + u_ambient*0.6);
  vec3 r = face < -0.5 ? u_background : face < 0.5 ? c * 1.15 : face < 1.5 ? c * (1.0 - u_lightSide*0.45) : c * (1.0 - u_lightSide*0.7);
  outColor = vec4(mix(src, r, u_blend), 1.0); }` });

const BLINDS_C = (o) => [['image', 'Back image', 'image'], ['orientation', 'Strips', ['Vertical', 'Horizontal'], o.orientation], ['panels', 'Panels', 2, 60, 1, o.panels], ['angle', 'Angle', -85, 85, 1, o.angle], ['wave', 'Wave', 0, 1, 0.01, o.wave], ['wavePhase', 'Wave phase', 0, 6.283, 0.01, 0], ['flip', 'Flip', 0, 1, 0.01, o.flip], ['stagger', 'Stagger', 0, 1, 0.01, o.stagger], ['perspective', 'Perspective', 0, 1, 0.01, o.perspective], ['light', 'Lighting', 0, 1, 0.01, 0.6], ['background', 'Gap colour', '#0b0b0d']];
const BLINDS_FS = `void main(){ vec2 uv = v_uv; bool vert = u_orientation < 0.5; float x = vert ? uv.x : uv.y; float y = vert ? uv.y : uv.x;
  float id = floor(x * u_panels); float f = fract(x * u_panels) - 0.5;
  float t = id / max(u_panels - 1.0, 1.0);
  float ang = radians(u_angle) * (1.0 + u_wave * sin(t * TAU + u_wavePhase)) + PI * clamp(u_flip * (1.0 + u_stagger) - t * u_stagger, 0.0, 1.0);
  float ca = cos(ang); float w = abs(ca);
  vec3 col = u_background;
  if (abs(f) < w * 0.5){
    float lf = f / max(w, 1e-3);
    float persp = 1.0 + u_perspective * sin(ang) * lf * 0.6;
    float yy = (y - 0.5) / persp + 0.5;
    float xx = (id + 0.5 + lf) / u_panels;
    vec2 suv = vert ? vec2(xx, yy) : vec2(yy, xx);
    bool back = ca < 0.0;
    vec3 front = tex(clamp(suv, 0.0, 1.0));
    vec3 backc = u_imageLoaded > 0.5 ? texture(u_image, clamp(vec2(1.0 - suv.x, suv.y), 0.0, 1.0)).rgb : vec3(luma(front)) * vec3(0.95, 0.9, 1.05);
    col = back ? backc : front;
    if (yy < 0.0 || yy > 1.0) col = u_background;
    col *= mix(1.0, 0.55 + 0.45 * w + 0.15 * sin(ang) * lf, u_light);
  }
  outColor = vec4(col, 1.0); }`;
def({ id: 'blinds', name: 'Blinds', cat: '3D', desc: 'Venetian blind slats turning in 3D.', c: BLINDS_C({ orientation: 1, panels: 18, angle: 55, wave: 0.5, flip: 0, stagger: 0.6, perspective: 0.3 }), motion: { def: 'flow', swell: [['angle', 0.15]], flow: [['wavePhase', 0.5, 6]] }, fs: BLINDS_FS });
def({ id: 'flip-panels', name: 'Flip Panels', cat: '3D', desc: 'Panels flip over to reveal another image.', c: BLINDS_C({ orientation: 0, panels: 8, angle: 0, wave: 0, flip: 0.45, stagger: 0.7, perspective: 0.5 }), motion: { def: 'breathe', swell: [['flip', 0.35]] }, fs: BLINDS_FS });

def({ id: 'point-cloud', name: 'Point Cloud', cat: '3D', desc: 'Your image as a rotating 3D point cloud.',
  c: [['spacing', 'Point spacing', 2, 16, 1, 4], ['depth', 'Depth', 0, 2, 0.01, 0.8], ['yaw', 'Yaw', -60, 60, 1, 25], ['pitch', 'Pitch', -60, 60, 1, -12], ['pointSize', 'Point size', 0.3, 2, 0.01, 1], ['zoom', 'Zoom', 0.4, 1.5, 0.01, 0.9], ['depthMode', 'Depth from', ['Brightness', 'Darkness'], 0], ['background', 'Background', '#050507']],
  motion: { def: 'flow', swell: [['depth', 0.3]], flow: [['yaw', 0.25], ['pitch', 0.1]] },
  splat: {
    count: (c, w, h) => { const k = Math.max(w, h) / 1000, st = Math.max(1, c.spacing * k); return Math.floor(w / st) * Math.floor(h / st); },
    bg: c => c.background,
    vs: `out vec3 v_col;
void main(){ float k = max(u_resolution.x, u_resolution.y)/1000.0; float st = max(1.0, u_spacing*k); float cols = floor(u_resolution.x/st);
  float id = float(gl_VertexID); vec2 cell = vec2(mod(id, cols), floor(id/cols)); vec2 uv = (cell + 0.5)*st/u_resolution;
  vec3 c = texture(u_texture, uv).rgb; float l = luma(c); if (u_depthMode > 0.5) l = 1.0 - l;
  vec2 a = aspectVec(); vec3 p = vec3((uv - 0.5) * a, (l - 0.5) * u_depth * 0.5);
  float cy = cos(radians(u_yaw)), sy = sin(radians(u_yaw)), cp = cos(radians(u_pitch)), sp = sin(radians(u_pitch));
  p = vec3(cy*p.x + sy*p.z, p.y, -sy*p.x + cy*p.z);
  p = vec3(p.x, cp*p.y - sp*p.z, sp*p.y + cp*p.z);
  float persp = 1.6 / (1.6 - p.z);
  vec2 s = p.xy * persp * u_zoom / a;
  gl_Position = vec4(s * 2.0, -p.z*0.1, 1.0);
  gl_PointSize = max(1.0, u_pointSize * st * 0.9 * persp);
  v_col = c * (0.75 + 0.5 * (p.z + 0.5)); }`,
    fs: `in vec3 v_col; void main(){ vec2 p = gl_PointCoord - 0.5; float a = 1.0 - smoothstep(0.35, 0.5, length(p)); if (a < 0.01) discard; outColor = vec4(v_col * a, a); }` } });

def({ id: 'pin-art', name: 'Pin Art', cat: '3D', desc: 'Pin-screen toy pressed into your image.',
  c: [['size', 'Pin size', 4, 40, 1, 12], ['relief', 'Relief', 0, 1, 0.01, 0.6], ['view', 'View angle', 0, 360, 1, 245], ['colour', 'Colour', 0, 1, 0.01, 0.75], ['gloss', 'Gloss', 0, 1, 0.01, 0.6], ['depthMode', 'Raised by', ['Brightness', 'Darkness'], 0], ['background', 'Board colour', '#0b0b0e']],
  motion: { def: 'flow', swell: [['relief', 0.25]], flow: [['view', 0.5, 16]] },
  fs: `void main(){ vec3 src = tex(v_uv); float s = u_size * scaleK(); vec2 P = gl_FragCoord.xy;
  vec2 dir = vec2(cos(radians(u_view)), sin(radians(u_view)));
  vec3 col = u_background; float best = -1.0;
  for (int i = 0; i < 6; i++){
    vec2 Q = P - dir * float(i) * s * 0.5; vec2 id = floor(Q / s);
    for (int j = 0; j < 2; j++){
      vec2 cid = id + (j == 0 ? vec2(0) : -sign(dir)*vec2(step(0.5, abs(dir.x)), step(0.5, abs(dir.y))));
      vec3 c = texPx((cid + 0.5) * s); float h = luma(c); if (u_depthMode > 0.5) h = 1.0 - h;
      float lift = h * u_relief * s * 2.5;
      vec2 head = (cid + 0.5) * s + dir * lift;
      float shaft = sdSeg(P, (cid + 0.5) * s, head) - s*0.08;
      float d = length(P - head) - s * 0.38;
      if (shaft < 0.0 && lift > best*0.0 && best < lift){ col = mix(vec3(0.35), c, u_colour) * 0.5; best = lift - 0.001; }
      if (d < 0.0 && lift >= best){ vec2 n2 = (P - head) / (s*0.38); float z = sqrt(max(0.0, 1.0 - dot(n2,n2)));
        vec3 base = mix(vec3(0.75), c, u_colour);
        float diff = 0.45 + 0.55 * dot(normalize(vec3(n2, z)), normalize(vec3(-0.4, 0.5, 0.75)));
        float spec = pow(max(0.0, dot(normalize(vec3(n2, z)), normalize(vec3(-0.3, 0.4, 0.86)))), 30.0);
        col = base * diff + spec * u_gloss; best = lift; }
    }
  }
  outColor = vec4(col, 1.0); }` });

def({ id: 'droste', name: 'Droste', cat: '3D', desc: 'The picture contains itself, forever.',
  c: [['centerX', 'Center X', 0, 1, 0.01, 0.5], ['centerY', 'Center Y', 0, 1, 0.01, 0.5], ['scale', 'Nesting', 0.1, 0.8, 0.01, 0.4], ['spiral', 'Spiral', ['Rings', 'Spiral', 'Double spiral', 'Triple spiral'], 1], ['zoom', 'Zoom', 0, 1, 0.01, 0], ['rotation', 'Rotation', 0, 360, 1, 0], ['frame', 'Mat', 0, 0.1, 0.001, 0.02], ['frameColor', 'Mat colour', '#f4f1ea']], handles: [['centerX', 'centerY', 'Center']],
  motion: { def: 'flow', swell: [['scale', 0.1]], flow: [['zoom', 0.5, 10]] },
  fs: `void main(){ vec2 C = vec2(u_centerX, 1.0 - u_centerY);
  vec2 q = rot(radians(u_rotation)) * ((v_uv - C) * 2.0 * aspectVec()) / aspectVec();
  float k = -log(u_scale);
  float r = max(max(abs(q.x), abs(q.y)), 1e-5); float th = atan(q.y, q.x);
  float sp = floor(u_spiral + 0.5);
  float lr = log(r) + sp * k * (th + PI) / TAU;
  float lr2 = mod(lr + u_zoom * k, k) - k;
  vec2 q2 = q * exp(lr2 - lr);
  vec2 uv = C + q2 * 0.5;
  vec3 c = texture(u_texture, clamp(uv, 0.0, 1.0)).rgb;
  float edge = max(abs(q2.x), abs(q2.y));
  c = mix(c, u_frameColor, step(1.0 - u_frame * 6.0, edge) * step(0.0005, u_frame));
  outColor = vec4(c, 1.0); }` });

