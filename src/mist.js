// Living mist: a low bank of fog that spells part, blow into rings and light up.
// It has no memory. Every picture is worked out from a list of wakes (where something passes or passed, and how long ago), so any moment can be shown, slowed or filmed.
// 1. field: seen from above, how much fog stands where, how high, and how much light each side's magic leaves in it.
// 2. march: a walk through that bank along every line of sight, up to the first solid thing.
// That mist should answer to spells was learnt from Eteru ThreeJS VFX (SunneV, Apache 2.0); the formulas here are our own.
import * as T from 'three'
import { formula } from './stage.js'

const MOST = 24, BOX = [-15, -5.7, 36, 19], TOP = 1.75      // west, north, width, depth in metres
const PASS = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }'

// Soft noise in three dimensions that repeats after 32 cells.
function grain() {
  const n = 32, d = new Uint8Array(n * n * n); let s = 7
  for (let i = 0; i < d.length; i++) { s = (s * 1664525 + 1013904223) >>> 0; d[i] = s >>> 24 }
  const t = new T.Data3DTexture(d, n, n, n); t.format = T.RedFormat; t.minFilter = t.magFilter = T.LinearFilter; t.wrapS = t.wrapT = t.wrapR = T.RepeatWrapping; t.unpackAlignment = 1; t.needsUpdate = true
  return t
}

const FIELD = `precision highp sampler3D; uniform sampler3D grain; uniform float clock; uniform vec4 box, path[${MOST}], form[${MOST}]; uniform vec2 kind[${MOST}]; uniform int count; varying vec2 vUv;
float ns(vec2 p, float z){ return texture(grain, vec3(p, z)/32.).r; }
void main(){
  vec2 p = box.xy + vUv*box.zw, q = p; float open = 1., heap = 0., litA = 0., litB = 0.;
  for (int i = 0; i < count; i++){
    vec2 a = path[i].xy, v = path[i].zw - a; float t = clamp(dot(p-a,v)/max(dot(v,v),1e-5),0.,1.); vec2 away = p-a-v*t; float d = length(away), R = form[i].x, push = form[i].y, lit = form[i].z, wide = form[i].w;
    // The edge is torn: it runs ahead in some places and hangs back in others.
    vec2 dir = away/max(d,1e-4); float torn = ns(dir*2.6 + a*1.7 + kind[i].y*.6, float(i)*3.7)*.6 + ns(p*2.3, 9.+kind[i].y)*.4 - .5; d += torn*wide*1.5;
    float in1 = 1.-smoothstep(R-wide, R+wide*.35, d), rim = exp(-pow((d-R-wide*.35)/(wide*.8), 2.));
    if (kind[i].x < 2.) { open *= 1.-in1*push; heap += rim*push; q -= dir*push*exp(-max(d-R,0.)/(wide*2.5))*min(R,1.6)*.55; }
    float shine = lit*(rim + .35*in1); if (mod(kind[i].x, 2.) < .5) litA += shine; else litB += shine;
  }
  vec2 w = q - vec2(.21,.06)*clock; float n = ns(w*.55, clock*.10)*.5 + ns(w*1.25+7., clock*.17)*.32 + ns(w*2.9+3., clock*.25)*.18;
  float mass = smoothstep(.34,.64,n + .10*(1.-smoothstep(-4.5,1.5,p.y))); vec2 e = min(vUv, 1.-vUv)*box.zw; mass *= smoothstep(0.,3.,e.x)*smoothstep(0.,.8,p.y-box.y)*smoothstep(0.,5.,box.y+box.w-p.y);
  gl_FragColor = vec4(mass*open + min(heap,1.4)*.75*(.35+n), .20 + .50*n + .62*min(heap,1.3), min(litA,2.5), min(litB,2.5));
}`

const MARCH = (steps) => `precision highp sampler3D; uniform sampler3D grain; uniform sampler2D field, depth; uniform mat4 back; uniform vec3 eye, glowA, glowB; uniform vec4 box, lampA, lampB; uniform float clock, thick; varying vec2 vUv;
vec3 lampOn(vec4 L, vec3 glow, vec3 p){ vec3 d = L.xyz-p; float r2 = dot(d,d); return glow*(L.w/(1.+.09*L.w))*(.17/(1.+r2*.9) + .022/(1.+r2*.10)); }
void main(){
  vec4 far1 = back*vec4(vec3(vUv, texture2D(depth, vUv).r)*2.-1., 1.); vec3 ray = far1.xyz/far1.w-eye; float len = length(ray); ray /= len;
  vec3 inv = 1./(ray + vec3(lessThan(abs(ray), vec3(1e-5)))*1e-5), a = (vec3(box.x,0.,box.y)-eye)*inv, b = (vec3(box.x+box.z,${TOP},box.y+box.w)-eye)*inv, lo = min(a,b), hi = max(a,b);
  float s = max(0., max(lo.x, max(lo.y, lo.z))), e = min(len, min(hi.x, min(hi.y, hi.z))), left = 1.; vec3 sum = vec3(0.);
  if (e > s) {
    float dt = (e-s)/${steps}.; float j = fract(52.9829189*fract(dot(gl_FragCoord.xy, vec2(.06711056,.00583715))));
    for (int i = 0; i < ${steps}; i++){
      vec3 p = eye + ray*(s + (float(i)+j)*dt); vec3 g = p*vec3(1.7,2.6,1.7) - vec3(.36,-.10,.10)*clock;
      float n = texture(grain, g/32.).r, m = texture(grain, (g*2.7 + n*2.)/32.).r, curl = (n-.5)*.7 + (m-.5)*.3;
      vec4 f = texture2D(field, (p.xz + vec2(curl, -curl)*.8 - box.xy)/box.zw); float h = p.y/max(f.y,.05);
      float d = f.x*exp(-h*h*1.5)*smoothstep(.30,.78, n*.58+m*.42 + .22*(1.-h))*smoothstep(1.2,5.,distance(p,eye))*thick; if (d < .002) continue;
      float k = 1.-exp(-d*dt);
      vec3 c = mix(vec3(.016,.021,.033), vec3(.078,.096,.135), clamp(p.y*1.1 + curl*.5 + .1, 0., 1.)) + lampOn(lampA, glowA, p) + lampOn(lampB, glowB, p) + (glowA*f.z + glowB*f.w)*(.10+.90*n*n)*.62;
      sum += left*k*c; left *= 1.-k; if (left < .02) break;
    }
  }
  gl_FragColor = vec4(sum, left);
}`

export function createMist(r, scene, small) {
  const half = { type: T.HalfFloatType, depthBuffer: false }, field = new T.WebGLRenderTarget(small ? 256 : 384, small ? 128 : 192, half), bank = new T.WebGLRenderTarget(4, 4, half)
  const v = (value) => ({ value }), vecs = (n, K) => v(Array.from({ length: n }, () => new K())), noise = grain(), box = v(new T.Vector4(...BOX)), clock = v(0)
  const mat = (fragmentShader, uniforms, more) => new T.ShaderMaterial({ vertexShader: PASS, fragmentShader, uniforms, depthTest: false, depthWrite: false, ...more })
  const F = mat(FIELD, { grain: v(noise), clock, box, path: vecs(MOST, T.Vector4), form: vecs(MOST, T.Vector4), kind: vecs(MOST, T.Vector2), count: v(0) })
  const M = mat(MARCH(small ? 9 : 16), { grain: v(noise), field: v(field.texture), depth: v(null), back: v(new T.Matrix4()), eye: v(new T.Vector3()), glowA: v(new T.Vector3()), glowB: v(new T.Vector3()), lampA: v(new T.Vector4()), lampB: v(new T.Vector4()), box, clock, thick: v(2.6) })
  // Five looks at the small picture hide the grain of the walk.
  const LAY = mat('uniform sampler2D bank; uniform vec2 pixel; varying vec2 vUv; void main(){ gl_FragColor = texture2D(bank,vUv)*.28 + (texture2D(bank,vUv+pixel*vec2(1.,.4))+texture2D(bank,vUv+pixel*vec2(-.4,1.))+texture2D(bank,vUv-pixel*vec2(1.,.4))+texture2D(bank,vUv-pixel*vec2(-.4,1.)))*.18; }', { bank: v(bank.texture), pixel: v(new T.Vector2()) }, { transparent: true, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.SrcAlphaFactor, blendSrcAlpha: T.ZeroFactor, blendDstAlpha: T.OneFactor })
  const list = []
  return {
    on: false, list, thick: M.uniforms.thick,
    // from, to: [x, z]. r: how far it clears. push 0..1. lit: light left in the edge. wide: how soft the edge is. who: 0 or 1, whose colour.
    add(from, to, r, push, lit = 0, wide = .4, who = 0, age = 0) { if (push > .02 || lit > .02) list.push([from, to, r, push, lit, wide, who, age]) },
    size(W, H) { const k = small ? .4 : .5; bank.setSize(Math.max(1, Math.round(W * k)), Math.max(1, Math.round(H * k))); LAY.uniforms.pixel.value.set(1.1 / bank.width, 1.1 / bank.height) },
    draw(to, target, depth, camera, lamps, glow, seconds) {
      if (this.on) {
        // Too many: the strongest stay.
        const L = list.length > MOST ? list.sort((a, b) => b[3] + b[4] - a[3] - a[4]).slice(0, MOST) : list, u = F.uniforms, m = M.uniforms
        L.forEach(([a, b, R, push, lit, wide, who, age], i) => { u.path.value[i].set(a[0], a[1], b[0], b[1]); u.form.value[i].set(R, push, lit, wide); u.kind.value[i].set(who, age) })
        u.count.value = L.length; clock.value = seconds; m.depth.value = depth; m.eye.value.copy(camera.position); m.back.value.multiplyMatrices(camera.matrixWorld, camera.projectionMatrixInverse)
        m.lampA.value.copy(lamps[0]); m.lampB.value.copy(lamps[1]); m.glowA.value.copy(glow[0]); m.glowB.value.copy(glow[1])
        to(field, F); to(bank, M); to(target, LAY)
      }
      list.length = 0
    }
  }
}

// What one spell does to the mist at second t of its film. S: { lamp, strikes, size, t, reach, hit, at: [x, y, z] of the hand, yaw, who, broken, line }. line: a ray, which holds the whole way open.
export function spellWakes(mist, S) {
  const { lamp: L, t, size = 1, who = 0 } = S; if (!L) return
  const R = S.reach / size, xAt = formula('T,R,H', L.x), powerAt = formula('T,R,H', L.strength), c = Math.cos(S.yaw ?? 0), s = Math.sin(S.yaw ?? 0), spot = (x) => [S.at[0] + c * x, S.at[2] - s * x], big = Math.sqrt(size), whole = 1 - Math.min(1, Math.abs(S.broken ?? 0) * 1.5)
  const bright = (q) => { const p = powerAt(q, R, S.hit); return Number.isFinite(p) ? Math.min(1, p / 5) : 0 }, x = (q) => { const p = xAt(q, R, S.hit) * size; return Number.isFinite(p) ? (S.lean && S.line ? S.reach * (.5 + S.lean) : p) : 0 }
  const T1 = t - S.strikes(S.reach), hits = S.hit < 2 && T1 >= 0
  // The breath drawn in at the hand.
  const now = bright(t); mist.add(spot(0), spot(0), .55 * big, .55 * now * whole, .5 * now * whole, .4, who, 0)
  if (S.line) { const mid = S.answer ? Math.min(x(t), S.reach) : x(t); if (now > .05 && x(t) > .3) { mist.add(spot(.2), spot(mid), .62, .95 * now * whole, .8 * now, .36, who, t); if (S.answer && T1 < 0) mist.add(spot(mid), spot(S.reach), .62, .95 * now, .8 * now, .36, 1 - who, t) } }
  else for (let k = 0, step = .11; k < 9; k++) {      // the way it came, closing again behind it
    const q = t - k * step, x1 = x(q), x0 = x(q - step); if (q < step || Math.abs(x1 - x0) < .03) continue
    const old = k * step, p = bright(q) * whole; mist.add(spot(x0), spot(x1), (.42 + .50 * Math.sqrt(old)) * big, Math.min(1, .5 + p) * .97 * Math.exp(-old * 1.1), 1.1 * p * Math.exp(-old * 3.2), .30 + .22 * old, who, old)
  }
  if (hits && T1 < 5) { const go = 1 - Math.exp(-T1 * 3.4), at = spot(S.line ? S.reach * .97 : S.reach - .1); mist.add(at, at, (.4 + 2.9 * go) * Math.sqrt(big), .98 * Math.exp(-Math.max(0, T1 - .5) * 1.05), 1.7 * Math.exp(-T1 * 1.7), .26 + .42 * go, who, T1) }
}
