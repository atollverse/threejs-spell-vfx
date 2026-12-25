// The live stage of the spell library: a ruined nave at night, one spell, one thing it strikes.
// Spells are drawn from their time alone (fx/*.mjs), so any moment can be shown, slowed or filmed.
// Bloom and the way layers are built follow Nightglass Afterstrike (Kevin Ngo, MIT).
import * as T from 'three'
import { clocks, pieces, crumbles, NEVER, HOW } from './fx/breaks.mjs'
import { random, mesh, put, card, SHARED, SKINS, stand, hurt } from './fx/shared.mjs'
import { createMist, spellWakes } from './mist.js'

const HOME = -1.34
const cache = new Map()
export const formula = (args, text) => {
  const key = args + text
  if (!cache.has(key)) cache.set(key, new Function(...args.split(','), 'const {pow,exp,sin,min,max}=Math,saturate=(x)=>Math.min(1,Math.max(0,x));return ' + text))
  return cache.get(key)
}
const PASS = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }'
const pass = (frag, uniforms) => new T.ShaderMaterial({ uniforms: Object.fromEntries(Object.entries(uniforms).map(([k, v]) => [k, { value: v }])), vertexShader: PASS, fragmentShader: frag, depthTest: false, depthWrite: false })

// Turns every colour by an angle and leaves white and brightness alone.
export function hue(angle) {
  const c = Math.cos(angle), s = Math.sin(angle), r = [.299, .587, .114]
  const a = [[.701, -.587, -.114], [-.299, .413, -.114], [-.3, -.588, .886]], b = [[.168, .330, -.497], [-.328, .035, .292], [1.25, -1.05, -.203]]
  return new T.Matrix3().set(...[0, 1, 2].flatMap((i) => [0, 1, 2].map((j) => r[j] + a[i][j] * c + b[i][j] * s)))
}

const HEAD = 'uniform float uTime, uPower, uReach, uHit, uBroken, uLean; uniform vec3 uEye, uDown, uNormal; uniform mat4 uPose; uniform vec2 uRes; uniform mat3 uHue, uHueB;\n'
const PLACE = 'varying vec3 vW, vN; void main(){ mat3 m = mat3(modelMatrix); vN = m*(normal/vec3(dot(m[0],m[0]),dot(m[1],m[1]),dot(m[2],m[2]))); vec4 p = modelMatrix*vec4(position,1.); vW = p.xyz; gl_Position = projectionMatrix*viewMatrix*p; }'
// Bodies that move by a skeleton stand in the same light.
const PLACE_BODY = 'attribute vec4 color; varying vec3 vW, vN; varying vec4 vC;\n#include <skinning_pars_vertex>\nvoid main(){ vC = color; vec3 objectNormal = normal, transformed = position;\n#include <skinbase_vertex>\n#include <skinnormal_vertex>\n#include <skinning_vertex>\n vN = mat3(modelMatrix)*objectNormal; vec4 p = modelMatrix*vec4(transformed,1.); vW = p.xyz; gl_Position = projectionMatrix*viewMatrix*p; }'
const FOG = 'vec3 night(vec3 w){ float y = clamp(w.y/7., 0., 1.); return mix(vec3(.026,.031,.042), vec3(.010,.012,.018), y); }\n'

// Everything solid is lit by a cold moon from behind and by the spell's own lamp.
const solid = (skin, spell, kind) => HEAD.replace('uniform mat3 uHue, uHueB;', 'uniform mat3 uHue; uniform vec4 uDummy, uLamp, uLampB; uniform vec3 uGlowA, uGlowB; varying vec4 vC;') + SHARED + spell.common + spell.light + FOG + `
varying vec3 vW, vN;
void main(){
  vec3 n = normalize(vN), eye = normalize(cameraPosition - vW), q = vW, glow = vec3(0.), col; if (dot(n, eye) < 0.) n = -n;
  float wet = 0.;
  ${kind === 'floor' ? `vec2 g = vec2(vW.x*.55 + .5*step(1.,mod(floor(vW.z*.8),2.)), vW.z*.8), c = floor(g), f = fract(g);
  float far1 = length(vW-cameraPosition), seam = min(min(f.x,1.-f.x)*1.45, min(f.y,1.-f.y)), n1 = fbm(vW.xz*1.3+90.);
  col = vec3(.050,.047,.042)*(.6+.8*hash(c+200.))*(.5+n1)*mix(.25,1.,smoothstep(0.,.03+far1*.002,seam));
  n = normalize(n + .10*vec3(fbm(vW.xz*7.+40.)-.5, 0., fbm(vW.xz*7.+70.)-.5) + .05*vec3(hash(c+7.)-.5,0.,hash(c+9.)-.5)); wet = smoothstep(.35,.75,n1);`
  : kind === 'dummy' ? 'q = lean(vW, -uDummy.x, uDummy.w); col = SKIN; col = suffer(col, q, uDummy); glow = embers(q, uDummy);' : kind === 'body' ? 'col = vC.rgb*(1.-.75*vC.a); wet = .55 + vC.a;' : 'col = SKIN; wet = .12;'}
  vec3 moon = normalize(vec3(.35,.55,-.75));
  vec3 lit = vec3(.30,.33,.40)*(.55+.45*n.y) + vec3(.55,.70,1.)*(max(0.,dot(n,moon))*1.1 + pow(1.-max(0.,dot(n,eye)),3.)*max(0.,.3+dot(-eye,moon))*.9);
  vec3 shine = vec3(.35,.45,.65)*pow(max(0.,dot(reflect(-eye,n),moon)),24.)*wet*.35;
  vec3 near1 = vec3(0.);
  for (int i = 0; i < ${spell.two ? 2 : 1}; i++) {   // a duel has two lamps, each in its caster's colour
    vec4 L = i == 0 ? lightAt() : uLampB; vec3 d = (uPose*vec4(L.xyz,1.)).xyz - vW; float r2 = dot(d,d); vec3 l = d/sqrt(r2), lamp = ${spell.two ? 'i == 0 ? uGlowA : uGlowB' : 'max(uHue*GLOW, vec3(0.))'};
    lit += lamp*L.w*max(0.,dot(n,l)*.85+.15)/(r2+.3)*1.6;
    shine += lamp*L.w*pow(max(0.,dot(reflect(-eye,n),l)),40.)/(r2*.35+1.)*wet*.55; near1 += lamp*L.w${spell.two ? '/(1.+r2*.12)' : ''};
  }
  ${kind === 'body' ? `vec3 rf = reflect(-eye,n); float fres = pow(1.-max(0.,dot(n,eye)),4.), sky1 = smoothstep(-.1,.9,rf.y)*.5 + .9*pow(max(0.,dot(rf,normalize(vec3(-.5,.35,.8)))),10.) + .5*pow(max(0.,dot(rf,normalize(vec3(.8,.25,.3)))),14.);
  shine += (vC.a > .1 ? vC.rgb*vC.a*1.1 : vec3(.05))*sky1*(vec3(.75,.80,.95) + near1*.12) + vec3(.45,.55,.75)*fres*.34; lit += vec3(.95,.86,.72)*max(0.,dot(n,normalize(vec3(-.5,.6,.7))))*.95;` : ''}
  float fog = 1.-exp(-max(length(vW-cameraPosition)-8.,0.)*.055);
  gl_FragColor = vec4(mix(col*lit + shine + glow, night(vW), fog), 1.);
}`.replaceAll('SKIN', skin).replaceAll('GLOW', `vec3(${(spell.lamp?.color ?? [1, .62, .28]).map((c) => c.toFixed(3))})`)

const SKY = 'varying vec3 vW; float h(vec2 p){ return fract(sin(dot(p, vec2(41.3,289.1)))*43758.5); } float ns(vec2 p){ vec2 i=floor(p), f=smoothstep(0.,1.,fract(p)); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y); }' +
  'void main(){ vec3 d = normalize(vW); vec2 p = d.xy/max(-d.z,.15); float c = ns(p*2.)*.55+ns(p*4.7)*.3+ns(p*11.)*.15, m = distance(d, normalize(vec3(.30,.34,-.89)));' +
  ' vec3 k = mix(vec3(.030,.036,.050), vec3(.008,.010,.016), clamp(d.y*1.6,0.,1.))*(.45+1.1*c); k += vec3(.55,.68,.95)*(smoothstep(.052,.048,m)*.9*(.7+.3*ns(p*30.)) + exp(-m*7.)*.11*(.5+c)); gl_FragColor = vec4(k, 1.); }'

// One layer of a spell as a mesh.
export function build(layer, spell, uniforms) {
  const g = new T.BufferGeometry(), d = layer.mesh.data, n = d.length / 12
  g.setAttribute('position', new T.Float32BufferAttribute(layer.mesh.position, 3))
  const all = new T.InterleavedBuffer(new Float32Array(d), 12)
  ;['a', 'b', 'c'].forEach((k, i) => g.setAttribute(k, new T.InterleavedBufferAttribute(all, 4, i * 4)))
  if (all.count !== n) throw new Error('mesh data')
  g.setIndex(layer.mesh.index)
  const breaks = !!clocks(spell) && !layer.snap, head = HEAD + SHARED + spell.common + (layer.extra ?? '')
  const end = layer.blend === 'air'
    ? 'vec2 dx = dFdx(vP.xy), dy = dFdy(vP.xy); float m = length(dx) + 1e-9; o = vec4(vec2(dot(o.xy,dx), dot(o.xy,dy))/(m*m)/uRes, 0., 1.); o.xy *= .2*min(1., .16/(length(o.xy)+1e-6));'
    : (layer.blend === 'solid' ? 'if (o.a < .5) discard; ' : '') + `o.rgb = max(${spell.other ? `(${spell.other} ? uHueB : uHue)` : 'uHue'}*o.rgb, vec3(0.));`
  const mat = new T.ShaderMaterial({
    uniforms, side: T.DoubleSide, forceSinglePass: true, transparent: layer.blend !== 'solid', depthWrite: layer.blend === 'solid', depthTest: layer.blend !== 'air' && !layer.glare,
    blending: { solid: T.NoBlending, over: T.CustomBlending }[layer.blend] ?? T.AdditiveBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor,
    vertexShader: head + `attribute vec4 a, b, c; varying vec3 vP, vW; varying vec4 vA, vB, vC;
      vec3 place(vec3 p, vec4 a, vec4 b, vec4 cc){ ${layer.place} }
      void main(){ vP = position; vA = a; vB = b; vC = c; vW = ${breaks && layer.blend !== 'air' ? 'shatter(place(position, a, b, c), uBroken)' : 'place(position, a, b, c)'}; gl_Position = projectionMatrix*viewMatrix*uPose*vec4(vW,1.); }`,
    fragmentShader: head + `varying vec3 vP, vW; varying vec4 vA, vB, vC;
      vec4 look(vec3 p, vec4 a, vec4 b, vec4 cc, vec3 world){ ${layer.look} }
      void main(){ vec4 o = look(vP, vA, vB, vC, vW); ${breaks ? `o = dissolve(o, ${crumbles(layer.look) === 'world' ? 'vW' : 'vP*3.'}, uBroken, ${layer.blend === 'air' ? '1.' : '0.'});` : ''} ${end} gl_FragColor = o; }`
  })
  const m = new T.Mesh(g, mat)
  m.frustumCulled = false
  return m
}

const SHAPES = { box: new T.BoxGeometry(1, 1, 1), ball: new T.SphereGeometry(.5, 28, 20), tube: new T.CylinderGeometry(.5, .5, 1, 24), cone: new T.ConeGeometry(.5, 1, 28), beam: new T.CylinderGeometry(.5, .5, 1, 24).rotateX(Math.PI / 2) }
// A wall of pointed arches, and a broken one.
function arcade() {
  const wall = new T.Shape().moveTo(-19, 0).lineTo(23, 0).lineTo(23, 3.2).lineTo(20.5, 4.4).lineTo(18.6, 4.1).lineTo(16, 6.6).lineTo(12, 7.4).lineTo(9.4, 6.9).lineTo(6, 7.8).lineTo(-4, 7.8).lineTo(-6.4, 6.6).lineTo(-8.6, 6.9).lineTo(-11.5, 4.7).lineTo(-15, 5.1).lineTo(-19, 3)
  for (let x = -16; x < 21; x += 4) {
    const h = new T.Path(), w = 1.32, s = 2.7, top = 5.0
    h.moveTo(x - w, 0).lineTo(x - w, s).quadraticCurveTo(x - w, 4.1, x, top).quadraticCurveTo(x + w, 4.1, x + w, s).lineTo(x + w, 0)
    if (Math.abs(x - 2) < 13) wall.holes.push(h)
  }
  return new T.ExtrudeGeometry(wall, { depth: .7, bevelEnabled: true, bevelSize: .07, bevelThickness: .07, bevelSegments: 2, curveSegments: 14 })
}
const STONE = 'vec3(.075,.073,.070)*(.45+.9*fbm(vec2(q.x+q.z,q.y)*2.2+20.))*mix(.55,1.,smoothstep(0.,.05,min(abs(fract(q.y*1.9)-.5),.5)))'

const small = matchMedia('(max-width: 820px), (pointer: coarse)').matches

export function createStage(canvas) {
  const r = new T.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' })
  const errors = []
  r.debug.onShaderError = (gl, prog, vs, fs) => { errors.push([gl.getProgramInfoLog(prog), gl.getShaderInfoLog(vs), gl.getShaderInfoLog(fs)].join('\n').slice(0, 800)); console.error(errors.at(-1)) }
  r.outputColorSpace = T.LinearSRGBColorSpace
  r.autoClear = false
  const camera = new T.PerspectiveCamera(30, 1, .1, 400), room = new T.Scene(), air = new T.Scene(), world = new T.Scene()
  const half = { type: T.HalfFloatType }, samples = small ? 2 : 4
  const main = new T.WebGLRenderTarget(4, 4, { ...half, samples }), bend = new T.WebGLRenderTarget(4, 4, half), bent = new T.WebGLRenderTarget(4, 4, { ...half, samples })
  main.depthTexture = new T.DepthTexture(4, 4, T.UnsignedIntType)
  const mips = [...Array(6)].map(() => new T.WebGLRenderTarget(4, 4, { ...half, depthBuffer: false }))
  const blur = pass(`uniform sampler2D image; uniform vec2 pixel; uniform float highPass; varying vec2 vUv; vec3 tap(float x, float y){ return min(vec3(18.), texture2D(image, vUv+vec2(x,y)*pixel).rgb); }
    void main(){ vec3 s = tap(0.,0.)*.2+(tap(-1.,-1.)+tap(1.,-1.)+tap(-1.,1.)+tap(1.,1.))*.12; s += (tap(0.,-1.8)+tap(0.,1.8)+tap(-1.8,0.)+tap(1.8,0.))*.08; float b = max(s.x,max(s.y,s.z)); s *= highPass == 0. ? 1. : smoothstep(.33*highPass,1.83*highPass,b); gl_FragColor = vec4(s,1.); }`, { image: null, pixel: new T.Vector2(), highPass: 0 })
  // The air only moves what is behind it. Looking along the ground a small shift jumps over many paving stones and turns them to marble, so it may reach no further than STRETCH of the distance.
  const STRETCH = .06, warp = pass(`uniform sampler2D base, bend, deep; varying vec2 vUv;
    float away(vec2 u){ float n = ${camera.near.toFixed(3)}, f = ${camera.far.toFixed(1)}; return n*f/(f-texture2D(deep, u).r*(f-n)); }
    void main(){ vec2 o = texture2D(bend, vUv).rg, edge = min(vUv, 1.-vUv)*.9+.0005; o *= edge/(edge + max(abs(o)-edge*.5, 0.)); float z = away(vUv); o *= min(1., ${STRETCH}*z/(abs(away(vUv+o)-z)+.01)); gl_FragColor = vec4(texture2D(base, vUv+o*.985).r, texture2D(base, vUv+o).g, texture2D(base, vUv+o*1.015).b, 1.); }`, { base: main.texture, bend: bend.texture, deep: main.depthTexture })
  const GLOWS = Object.fromEntries(mips.map((m, i) => ['b' + i, m.texture])), SHOWN = `uniform sampler2D base, b0, b1, b2, b3, b4, b5; varying vec2 vUv;
    vec3 shown(vec2 u){ vec3 g = texture2D(b0,u).rgb*.13 + texture2D(b1,u).rgb*.12 + texture2D(b2,u).rgb*.10 + texture2D(b3,u).rgb*.07 + texture2D(b4,u).rgb*.06 + texture2D(b5,u).rgb*.03;
      vec3 c = texture2D(base, u).rgb + g; vec2 v = u-.5; c *= 1.-.55*dot(v,v);
      return clamp((c*(2.51*c+.03))/(c*(2.43*c+.59)+.14), 0., 1.); }`
  const tone = pass(`${SHOWN} uniform sampler2D calm; uniform vec2 cell;
    // Four taps between the patches make one soft curve of them: the eye sees a room that dims, never the edge of a patch.
    float let1(){ vec2 p = vUv/cell-.5, f = fract(p), i = (floor(p)+.5)*cell, w0 = (1.-f)*(1.-f)*(1.-f)/6., w1 = (4.-6.*f*f+3.*f*f*f)/6., w3 = f*f*f/6., w2 = 1.-w0-w1-w3, g0 = w0+w1, g1 = w2+w3;
      vec2 a = i+(w1/g0-1.)*cell, b = i+(w3/g1+1.)*cell; return g0.y*(g0.x*texture2D(calm, a).g+g1.x*texture2D(calm, vec2(b.x, a.y)).g)+g1.y*(g0.x*texture2D(calm, vec2(a.x, b.y)).g+g1.x*texture2D(calm, b).g); }
    void main(){ vec3 c = pow(shown(vUv)*let1(), vec3(1./2.2));
      c += (fract(sin(dot(gl_FragCoord.xy, vec2(12.98,78.23)))*43758.5)-.5)/255.; gl_FragColor = vec4(c, 1.); }`, { base: bent.texture, ...GLOWS, calm: null, cell: new T.Vector2() })
  // Nobody may get a seizure from this, whatever is cast, however often and fast. The picture is watched in patches of PATCH points, as large as the harm is (a quarter of what the eye takes in), so small sparks stay as bright as they are.
  // A patch may leap in brightness twice, then about once a second; a leap beyond that is held down until its time has come. The first flashes stay as they are, flicker does not. soft: light also only grows slowly.
  // Checked by scripts/flashes.py. (Patches of 8 points passed the check as well, and left dirty blotches on everything.)
  // Kept for each patch: brightness shown, how much of the light is let through, leaps lately, and the lowest (or, above 1, 2 + the highest) brightness since the last turn.
  const calms = [0, 1].map(() => new T.WebGLRenderTarget(4, 4, { ...half, depthBuffer: false })), LEAP = .05, PATCH = 80
  const calm = pass(`${SHOWN} uniform sampler2D was; uniform vec2 cell; uniform float dt, soft, fresh;
    void main(){ vec3 c = vec3(0.); for (int y = 0; y < 12; y++) for (int x = 0; x < 12; x++) c += shown(vUv + (vec2(float(x), float(y))-5.5)*cell/12.)/144.;
      float now1 = max(dot(c, vec3(.2126,.7152,.0722)), 1.2*(c.r-c.g-c.b));      // deep red counts for more than its light
      vec4 p = texture2D(was, vUv); if (fresh > .5) { gl_FragColor = vec4(now1, 1., 0., now1); return; }
      // Neighbours remember together, so that they dim together.
      float near1 = (texture2D(was, vUv+vec2(cell.x,0.)).b+texture2D(was, vUv-vec2(cell.x,0.)).b+texture2D(was, vUv+vec2(0.,cell.y)).b+texture2D(was, vUv-vec2(0.,cell.y)).b)/4.;
      float L = now1, leaps = max(0., mix(p.b, near1, .3)-dt), mark = p.a; if (soft > .5) L = min(L, p.r + .30*dt);
      if (mark < 1.5) { mark = min(mark, p.r); if (L-mark > ${LEAP}) { if (leaps > .35) L = mark + ${LEAP}*.9; else { leaps += 1.; mark = 2. + L; } } else mark = min(mark, L); }
      else { mark = max(mark, 2.+L); if (mark-2.-L > ${LEAP}) mark = L; }
      gl_FragColor = vec4(L, min(1., (L+.002)/(now1+.002)), leaps, mark); }`, { base: bent.texture, ...GLOWS, was: null, cell: new T.Vector2(), dt: 0, soft: 0, fresh: 1 })
  let calm_at = -1
  function soothe(time) {
    const w = Math.max(4, Math.round(fixed ? fixed[0] / fixed[1] * 9 : canvas.clientWidth / PATCH)), h = Math.max(4, fixed ? 9 : Math.round(canvas.clientHeight / PATCH)), u = calm.uniforms, dt = time - calm_at, anew = calms[0].width !== w || calms[0].height !== h
    if (anew) for (const c of calms) c.setSize(w, h)
    u.was.value = calms[0].texture; u.cell.value.set(1 / w, 1 / h); tone.uniforms.cell.value.copy(u.cell.value); u.dt.value = dt < 0 ? 1 / 60 : Math.min(dt, .1); u.soft.value = out.soft ? 1 : 0; u.fresh.value = anew || calm_at < 0 || out.raw ? 1 : 0; calm_at = time
    to(calms[1], calm); calms.reverse(); tone.uniforms.calm.value = calms[0].texture
  }
  const DARK = new T.Vector3(.02, .02, .02), quad = new T.Mesh(new T.PlaneGeometry(2, 2)), flat = new T.OrthographicCamera()
  quad.frustumCulled = false
  const to = (target, mat) => { quad.material = mat; r.setRenderTarget(target); r.render(quad, flat) }

  // The place, the same for every spell; only its materials know which spell lights it.
  const floor = new T.Mesh(new T.PlaneGeometry(90, 60).rotateX(-Math.PI / 2)), arches = new T.Mesh(arcade()), rocks = new T.Group()
  arches.position.set(0, 0, -5.6)
  const dice = random(5)
  for (let i = 0; i < 46; i++) { const s = .08 + .5 * dice() ** 3, b = new T.Mesh(SHAPES.box); b.scale.set(s * (1 + dice()), s, s * (.7 + dice())); b.position.set(-13 + 30 * dice(), s * .35, -4.9 + 1.5 * dice() ** 2); b.rotation.set(dice(), dice() * 6, dice() * .6); rocks.add(b) }
  const dome = new T.Mesh(new T.SphereGeometry(100, 32, 20), new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, vertexShader: 'varying vec3 vW; void main(){ vW = position; gl_Position = projectionMatrix*viewMatrix*vec4(position,1.); }', fragmentShader: SKY }))
  dome.renderOrder = -1
  const post = new T.Group(), wall = new T.Group()
  room.add(dome, floor, arches, rocks, post, wall)

  // What the straw dummy throws at a shield: cold blue, never taken for a part of the spell.
  const bolt = new T.Group()
  {
    const lit = (c, soft) => new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, vertexShader: 'varying vec3 n, e; void main(){ vec4 p = modelViewMatrix*vec4(position,1.); n = normalize(normalMatrix*normal); e = normalize(-p.xyz); gl_Position = projectionMatrix*p; }', fragmentShader: `varying vec3 n, e; void main(){ gl_FragColor = vec4(vec3(${c})*pow(max(dot(n,e),0.),${soft}), 1.); }` })
    const core = new T.Mesh(new T.SphereGeometry(.10, 20, 14), lit('3.,5.,8.', '.7')), tail = new T.Mesh(new T.SphereGeometry(.5, 24, 16), lit('.25,.8,2.2', '1.6')), halo = new T.Mesh(new T.SphereGeometry(.24, 20, 14), lit('.10,.35,1.', '2.5'))
    tail.scale.set(1.5, .17, .17); tail.position.x = .62; bolt.add(core, tail, halo)
  }

  const mist = createMist(r, null, small), COLD = new T.Vector3(.30, .62, 1), own = [new T.Vector4(), new T.Vector4()], tint = [new T.Vector3(), new T.Vector3()]
  const sets = new Map(), lamp = new T.Vector4(0, 1, 0, 0), lampB = new T.Vector4(0, 1, 0, 0), glow = [new T.Vector3(1, .72, .38), new T.Vector3(1, .72, .38)], bodies = []
  function prepare(id, spell) {
    if (sets.has(id)) return sets.get(id)
    const size = spell.size ?? 1, o = spell.origin ?? [HOME, 1.25, 0]
    const pose = new T.Matrix4().makeTranslation(...o).multiply(new T.Matrix4().makeScale(size, size, size)).multiply(new T.Matrix4().makeTranslation(-o[0], -o[1], -o[2])), back = pose.clone().invert()
    const uniforms = { uTime: { value: 0 }, uLamp: { value: lamp }, uLampB: { value: lampB }, uGlowA: { value: glow[0] }, uGlowB: { value: glow[1] }, uLean: { value: 0 }, uBroken: { value: 0 }, uPower: { value: 0 }, uReach: { value: 3 }, uHit: { value: 0 }, uEye: { value: new T.Vector3() }, uPose: { value: pose }, uDown: { value: new T.Vector3(0, -1, 0) }, uNormal: { value: new T.Vector3(-1, 0, 0) }, uRes: { value: new T.Vector2(1, 1) }, uHue: { value: new T.Matrix3() }, uDummy: { value: new T.Vector4() } }
    const paint = (skin, kind) => new T.ShaderMaterial({ uniforms, vertexShader: PLACE, fragmentShader: solid(skin, spell, kind) })
    const mats = { floor: paint('vec3(0.)', 'floor'), stone: paint(STONE, 'stone'), wall: paint(SKINS.stone, 'stone'), body: new T.ShaderMaterial({ uniforms, vertexShader: PLACE_BODY, fragmentShader: solid('vec3(0.)', spell, 'body') }) }
    for (const k of ['straw', 'rope', 'wood', 'felt', 'sack']) mats[k] = paint(SKINS[k], 'dummy')
    const meshes = [...spell.layers, ...pieces(spell, { random, mesh, put, card })].map((l) => [l.blend === 'air', build(l, spell, uniforms)])
    const set = { spell, size, back, uniforms, mats, air: new T.Group(), body: new T.Group(), clock: clocks(spell) }
    for (const [isAir, m] of meshes) (isAir ? set.air : set.body).add(m)
    sets.set(id, set)
    return set
  }

  const hooks = {}, FLOOR = small ? .4 : .5
  let plain = false, was = [1, false]
  function smooth(off) { plain = off; for (const t of [main, bent]) { t.dispose(); t.samples = off ? 0 : samples } }
  let now = null, opts = { power: 0, reach: 4, target: 'person', hue: 0 }, scale = 1, fixed = null, view = { x: .5, y: .12, zoom: 1 }
  function dress() {
    const { mats, spell } = now
    floor.material = mats.floor; arches.material = mats.stone; for (const b of rocks.children) b.material = mats.stone
    post.clear(); wall.clear(); for (const b of bodies) b.material = mats.body
    const x = HOME + opts.reach
    if (opts.target !== 'none') for (const p of stand({ kind: opts.target === 'wall' ? 'wall' : 'dummy', x })) {
      const m = new T.Mesh(SHAPES[p.shape], mats[p.skin] ?? mats.wall)
      m.position.set(...p.at); m.scale.set(...p.size)
      if (opts.target === 'person') { m.position.x -= p.foot; post.position.x = p.foot; post.add(m) } else wall.add(m)
    }
    const u = now.uniforms
    u.uReach.value = (opts.target === 'none' ? spell.range.max : opts.reach) / now.size
    u.uHit.value = { person: 0, wall: 1, none: 2 }[opts.target]
    u.uPower.value = opts.power && spell.has.power ? 1 : 0
    u.uHue.value.copy(hue(opts.hue))
    u.uDummy.value.set(0, 0, 0, x + .13)
  }
  const guardOf = () => (now.spell.guard && opts.target === 'person' ? { how: 'held', blow: 2.3 } : null)
  function set(id, spell, o) {
    const next = prepare(id, spell)
    if (next !== now) { if (now) { world.remove(now.body); air.remove(now.air) } now = next; world.add(now.body); air.add(now.air) }
    opts = { ...opts, ...o }
    const way = guardOf()
    way ? world.add(bolt) : world.remove(bolt)
    dress()
  }
  // Until the last sparks are gone; a spell's own film runs on over an empty floor.
  const seconds = () => { const s = now.spell; return guardOf() ? 5.1 : Math.min(s.SECONDS, s.strikes(opts.target === 'none' ? s.range.max : opts.reach) + 2.6) }

  function resize() {
    const w = fixed ? fixed[0] : canvas.clientWidth, h = fixed ? fixed[1] : canvas.clientHeight
    if (!w || !h) return
    const dpr = fixed ? 1 : Math.min(devicePixelRatio || 1, small ? 1.6 : 1.75) * scale, W = Math.max(2, Math.round(w * dpr)), H = Math.max(2, Math.round(h * dpr))
    if (main.width === W && main.height === H) return
    r.setSize(W, H, false)
    main.setSize(W, H); bent.setSize(W, H); mist.size(W, H); bend.setSize(W >> 1, H >> 1)
    mips.forEach((m, i) => m.setSize(Math.max(1, Math.ceil(W / (2 << i))), Math.max(1, Math.ceil(H / (2 << i)))))
    camera.aspect = W / H
  }

  // The camera walks round the middle of the flight and stands back until all of it is seen.
  function look(t) {
    if (view.focus) return follow(t)
    const span = opts.target === 'none' ? 7 : opts.reach, tall = camera.aspect < .9, big = now.size > 3
    const turn = (fixed && tall && Math.abs(view.x) < .5 ? .62 : view.x) * Math.PI / 2 * .92 + Math.sin(t * .13) * .035, up = Math.min(1.1, Math.max(.02, view.y))
    const wide = (span + (big ? 6.2 : 2.8)) * Math.abs(Math.cos(turn)) + 1.9 * Math.abs(Math.sin(turn)), high = big ? 3.6 : 3.0
    const v = Math.tan(camera.fov * Math.PI / 360), dist = Math.max(wide / 2 / (v * camera.aspect * (fixed ? 1 : opts.free?.[0] ?? 1)), high / 2 / (v * (fixed ? 1 : opts.free?.[1] ?? 1))) * view.zoom * (fixed && tall ? (big ? .62 : .72) : 1) + span * .42 * Math.abs(Math.sin(turn))
    const at = new T.Vector3(HOME + span * .5 - (big ? 1.1 : 0), tall ? 1.15 : 1.3, 0)
    camera.position.set(at.x - Math.sin(turn) * Math.cos(up) * dist, Math.max(.35, at.y + Math.sin(up) * dist), Math.cos(turn) * Math.cos(up) * dist)
    camera.lookAt(at)
    aim()
  }
  function aim() {
    const m = opts.shift ?? [0, 0]
    camera.updateProjectionMatrix()
    camera.projectionMatrix.elements[8] = fixed ? 0 : -m[0]; camera.projectionMatrix.elements[9] = fixed ? 0 : -m[1]
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert()
    camera.updateMatrixWorld()
  }

  // Follows people instead of a flight: view.focus = { at: [x, y, z], wide, high } in metres, seen from the angle view.x.
  function follow(t) {
    const f = view.focus, part = fixed ? [1, 1] : opts.free ?? [1, 1], v = Math.tan(camera.fov * Math.PI / 360), turn = view.x * Math.PI + Math.sin(t * .13) * .03, up = Math.min(1.1, Math.max(.0, view.y))
    // Points to keep in the free part of the picture: the nearest place to stand from which all of them are seen, exactly.
    if (f.keep) {
      const d = [Math.sin(turn) * Math.cos(up), Math.sin(up), Math.cos(turn) * Math.cos(up)], r = [Math.cos(turn), 0, -Math.sin(turn)], q = [-Math.sin(turn) * Math.sin(up), Math.cos(up), -Math.cos(turn) * Math.sin(up)], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
      const span = (axis, k, m = 0) => { let P = -1e9, Q = -1e9; for (const p of f.keep) { const a = dot(p, axis), b = dot(p, d) * k; P = Math.max(P, a + b + m); Q = Math.max(Q, b - a + m) } return [(P + Q) / 2 / k, (P - Q) / 2] }
      const [d1, x] = span(r, v * camera.aspect * part[0], f.side), [d2, y] = span(q, v * part[1]), far = Math.max(d1, d2) * view.zoom, at = [0, 1, 2].map((i) => r[i] * x + q[i] * y + (out.soft ? 0 : f.sway?.[i] ?? 0))
      camera.position.set(at[0] + d[0] * far, Math.max(.25, at[1] + d[1] * far), at[2] + d[2] * far); camera.lookAt(...at); aim(); return
    }
    const dist = Math.max(f.wide / 2 / (v * camera.aspect * part[0]), f.high / 2 / (v * part[1])) * view.zoom
    camera.position.set(f.at[0] + Math.sin(turn) * Math.cos(up) * dist, Math.max(.3, f.at[1] + Math.sin(up) * dist), f.at[2] + Math.cos(turn) * Math.cos(up) * dist)
    camera.lookAt(...f.at); aim()
  }
  const throwing = (t) => (t < 0 ? -.30 * Math.min(1, Math.max(0, (t + .8) / .6)) ** 2 : t < .12 ? -.30 + .75 * (t / .12) : .45 * Math.exp(-(t - .12) * 3.2) * Math.cos((t - .12) * 9))
  function draw(real, wall_time = 0, eye_time = wall_time) {
    if (!now) return
    resize(); look(wall_time)
    const { spell, uniforms: u, clock, back } = now, g = guardOf(), more = [real, NEVER, opts.reach, g?.blow ?? spell.guard?.blow ?? 1000, HOW[g?.how] ?? 0]
    const t = clock ? formula('T,C,R,B,K', clock.clock)(...more) : real, broken = clock ? formula('T,C,R,B,K', clock.broken)(...more) : 0
    u.uTime.value = t; u.uBroken.value = broken
    u.uEye.value.copy(camera.position).applyMatrix4(back); u.uRes.value.set(bend.width, bend.height)
    let swing = 0
    if (g) {
      const leave = g.blow - .55, from = HOME + opts.reach - .35, k = (real - leave) / .55
      bolt.visible = real > leave - .35 && k < 1
      bolt.position.set(from + (HOME + .42 - from) * Math.max(k, 0), 1.42 - .10 * Math.max(k, 0), 0); bolt.scale.setScalar(Math.max(.001, Math.min(1, (real - leave + .35) / .3))); bolt.children[1].visible = k > 0
      swing = throwing(real - leave)
    }
    if (opts.target === 'person') {
      const h = hurt(spell, u.uPower.value), T1 = Math.max(0, t - spell.strikes(opts.reach)), s = (k) => (h.does.includes(k) ? formula('T,A', h.sums[k])(T1, h.strength) : 0), push = s('push') * (1 - s('freeze')), d = u.uDummy.value
      d.x = push; d.y = s('burn'); d.z = s('freeze') || -(h.does.includes('burn') && T1 > 0 ? Math.min(T1 / 1.5, 1) * .8 : 0)
      post.rotation.z = -push + swing; post.position.y = s('lift')
    }
    hooks.before?.()
    r.setClearColor(0, 1)
    r.setRenderTarget(bend); r.clear(); r.render(air, camera)
    r.setRenderTarget(main); r.clear(); r.render(room, camera)
    to(bent, warp)
    // The mist lies over the room and under the light of the spell.
    if (mist.on) {
      let lamps = [lamp, lampB], shine = glow; const L = spell.lamp
      if (L?.x) {
        const size = now.size, R = u.uReach.value, H = u.uHit.value, reach = R * size, line = spell.line ?? opts.line, power = Math.max(0, formula('T,R,H', L.strength)(t, R, H) || 0) * (1 - Math.min(1, Math.abs(broken))), x = (formula('T,R,H', L.x)(t, R, H) || 0) * size, both = line && H === 0 && t < spell.strikes(opts.reach)
        const person = opts.target === 'person' ? [HOME + opts.reach + .13, 0] : null
        spellWakes(mist, { lamp: L, strikes: spell.strikes, size, t, reach, hit: H, at: [HOME, 1.25, 0], broken, line, answer: both })
        if (person) mist.add(person, person, .30, .55, 0, .3)
        lamps = own; shine = tint; tint[0].set(...L.color).applyMatrix3(u.uHue.value).max(DARK); tint[1].copy(COLD).applyMatrix3(u.uHue.value).max(DARK)
        own[0].set(HOME + x, 1.25, .1, Math.min(power, 26)); own[1].set(HOME + reach - .6, 1.25, .1, both ? Math.min(power, 26) : 0)
      } else if (L) { shine = tint; tint[0].set(...L.color); tint[1].set(...L.color); if (spell.two) shine = glow }
      mist.draw(to, bent, main.depthTexture, camera, lamps, shine, wall_time)
    }
    r.setRenderTarget(bent); r.clearDepth(); r.render(world, camera)
    let last = bent
    for (const m of mips) { blur.uniforms.image.value = last.texture; blur.uniforms.pixel.value.set(1.38 / last.width, 1.38 / last.height); blur.uniforms.highPass.value = last === bent ? 1 : 0; to(m, blur); last = m }
    soothe(eye_time); to(null, tone)
  }
  let asked = new URLSearchParams(location.search).get('soft'); try { asked ??= localStorage.getItem('atoll-soft') } catch { /* closed to us */ }
  const out = {
    // Softer light: no quick flashes at all, no shaking camera. On by itself for those whose system asks for less motion.
    soft: asked ? asked === '1' : matchMedia('(prefers-reduced-motion: reduce)').matches,
    // For games: people in the hall, light and marks in the air.
    lamp, lampB, glow, hooks, mist, airs: air, bend, camera, join(mesh) { bodies.push(mesh); if (now) mesh.material = now.mats.body; room.add(mesh) }, leave(mesh) { bodies.splice(bodies.indexOf(mesh), 1); room.remove(mesh) }, marks: world,
    canvas, errors, set, draw, seconds, view, info: () => ({ width: main.width, height: main.height, scale, plain, ...r.info.memory, programs: r.info.programs.length, calls: r.info.render.calls }),
    // A weak card: draw fewer points (k: how many of them a side), at the end without smoothed edges. back() undoes the last step.
    slower(k = .85) { was = [scale, plain]; if (scale > FLOOR) { scale = Math.max(FLOOR, scale * k); return true } if (!plain) { smooth(true); return true } return false },
    back() { [scale] = was; if (plain !== was[1]) smooth(was[1]) },
    film(size) { fixed = size },
    settle() { const g = r.getContext(), px = new Uint8Array(4); g.readPixels(0, 0, 1, 1, g.RGBA, g.UNSIGNED_BYTE, px) },      // waits until the card is done
    async warm() { await Promise.all([r.compileAsync(room, camera), r.compileAsync(world, camera), r.compileAsync(air, camera)]) }
  }
  return out
}

// No spell: the hall, lit by the moon and by stage.lamp (x, y, z, strength).
export const NOTHING = { layers: [], common: 'float size(){ return 1.; } vec3 hand(){ return vec3(0.,1.25,0.); } vec4 strikeAt(){ return vec4(0.,-50.,0.,1e6); } vec3 drift(float t){ return vec3(0.); }\n', light: 'vec4 lightAt(){ return uLamp; }\n', lamp: { color: [1, .72, .38] }, has: {}, range: { min: 0, max: 4 }, strikes: () => 0, SECONDS: 1 }
