// Draws what scene.js acts out: people, what they hold, any number of spells at once, waves over the floor. Every step is kept, so any moment can be shown, slowed or filmed.
import * as T from 'three'
import { fighter } from './figure.js'
import { impact } from './impact.js'
import { NOTHING, build, hue, formula } from './stage.js'
import { clocks, pieces } from './fx/breaks.mjs'
import { random, mesh, put, card } from './fx/shared.mjs'
import { spellWakes } from './mist.js'
import { arm } from './arms.js'
import { createScene, HP } from './scene.js'
const HOME = -1.34, UP = 1.25, BURSTS = 8, RINGS = 3, HALL = { ...NOTHING, two: true }

// A wave over the floor that shows how far the harm spreads. Before it breaks: a thin line where it will end.
function wave() {
  const u = { age: { value: 0 }, radius: { value: 3 }, tint: { value: new T.Vector3(1, .7, .35) } }
  const m = new T.Mesh(new T.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), new T.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, depthTest: false, blending: T.AdditiveBlending, vertexShader: 'uniform float radius; varying vec2 p; void main(){ p = position.xz*(radius+.6); gl_Position = projectionMatrix*modelViewMatrix*vec4(p.x, .02, p.y, 1.); }',
    fragmentShader: `uniform float age, radius; uniform vec3 tint; varying vec2 p; float h(vec2 q){ return fract(sin(dot(q, vec2(41.3,289.1)))*43758.5); } float ns(vec2 q){ vec2 i = floor(q), f = smoothstep(0.,1.,fract(q)); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y); }
      void main(){ float r = length(p), a = atan(p.y,p.x), torn = ns(vec2(a*5.,r*2.))*.6 + ns(p*5.)*.4, line = exp(-pow((r-radius)/.022,2.))*smoothstep(.35,.5,abs(fract(a*7.64)-.5)+.12), v = 0.;
        if (age < 0.) v = line*.55; else { float R = min(radius, age*9.), k = R/radius, back1 = max(R-r,0.); v = exp(-pow((r-R)/(.07+.10*k),2.))*(1.6-.9*k)*(.4+torn)*step(age*9.,radius*1.02) + step(r,R)*exp(-back1*1.1)*pow(torn,3.)*1.5*exp(-age*2.4) + line*exp(-age*2.)*.9; }
        gl_FragColor = vec4(tint*v*1.2, 1.); }` }))
  m.frustumCulled = false; m.visible = false; return { mesh: m, u }
}

export function createTheatre(stage, pack, fx) {
  const joints = pack.joints, group = new T.Group(), airs = new T.Group(), made = new Map(), arms = {}, patterns = new Map(), pool = new Map(), spot = new T.Matrix4(), M = new T.Matrix4(), O = new T.Matrix4().makeTranslation(-HOME, -UP, 0), S1 = new T.Matrix4(), V = new T.Vector3(), Q = new T.Quaternion(), Z = new T.Vector3(0, 1, 0)
  const bursts = Array.from({ length: BURSTS }, impact), rings = Array.from({ length: RINGS }, wave); group.add(...bursts.map((b) => b.mesh), ...rings.map((r) => r.mesh)); stage.marks.add(group); stage.airs.add(airs)
  let people = [], tape = [], spans = [], hues = [hue(0), hue(3)], current = null, held = null, look = 0
  function pattern(id) {
    if (!patterns.has(id)) { const spell = fx[id], uniforms = { uTime: { value: 0 } }; patterns.set(id, { own: spell.layers.length, spell, list: [...spell.layers, ...pieces(spell, { random, mesh, put, card })].map((l) => [l.blend === 'air', build(l, spell, uniforms)]), size: spell.size ?? 1, breaks: !!clocks(spell) }) }
    return patterns.get(id)
  }
  function wear(id, k) {
    const key = id + k; if (pool.has(key)) return pool.get(key)
    const p = pattern(id), v = (value) => ({ value }), uniforms = { uTime: v(0), uBroken: v(0), uPower: v(0), uReach: v(3), uHit: v(0), uLean: v(0), uEye: v(new T.Vector3()), uPose: v(new T.Matrix4()), uDown: v(new T.Vector3(0, -1, 0)), uNormal: v(new T.Vector3(-1, 0, 0)), uRes: v(new T.Vector2(1, 1)), uHue: v(new T.Matrix3()), uHueB: v(new T.Matrix3()), uDummy: v(new T.Vector4()), uLamp: v(stage.lamp) }
    const parts = p.list.map(([isAir, m]) => { const mat = m.material.clone(); mat.uniforms = uniforms; const c = new T.Mesh(m.geometry, mat); c.frustumCulled = false; c.visible = false; (isAir ? airs : group).add(c); return c })
    const w = { uniforms, parts, back: new T.Matrix4(), on: false, p, show(on) { if (w.on !== on) { w.on = on; for (const c of parts) c.visible = on } } }; pool.set(key, w); return w
  }
  const lights = []
  function place(S, w) {
    const u = w.uniforms, k = S.size
    M.makeRotationY(S.yaw).multiply(spot.makeRotationZ(S.pitch)).setPosition(...S.at); u.uPose.value.copy(M).multiply(S1.makeScale(k, k, k)).multiply(O); w.back.copy(u.uPose.value).invert(); u.uDown.value.set(-Math.sin(S.pitch), -Math.cos(S.pitch), 0)
    u.uTime.value = S.T; u.uBroken.value = S.broken; u.uPower.value = S.power; u.uReach.value = S.reach / k; u.uHit.value = S.hit; u.uHue.value.copy(hues[S.who])
    w.show(S.broken < .95 && !(S.gone && !w.p.breaks)); if (w.on) for (let i = w.p.own; i < w.parts.length; i++) w.parts[i].visible = S.gone
    const L = w.p.spell.lamp, R = S.reach / k, power = formula('T,R,H', L.strength)(S.T, R, S.hit) * Math.max(0, 1 - S.broken * 3), x = formula('T,R,H', L.x)(S.T, R, S.hit) * k; if (!(power > .02) || !Number.isFinite(x)) return
    lights.push({ power: Math.min(power * (S.kind === 'melee' ? .3 : 1), S.kind === 'ground' ? 11 : 26), at: [S.at[0] + Math.cos(S.yaw) * Math.cos(S.pitch) * x, S.at[1] + Math.sin(S.pitch) * x + .1, S.at[2] - Math.sin(S.yaw) * Math.cos(S.pitch) * x + .3], colour: L.color, who: S.who })
  }
  const note = (S) => ({ id: S.fx, kind: S.kind, who: S.who, n: S.n, T: S.kind === 'shield' ? S.seen ?? 0 : S.T, at: [...S.at], yaw: S.yaw, pitch: S.pitch, reach: S.reach, hit: S.hit, power: S.power, broken: S.broken, size: S.size, gone: S.stage === 'gone' })
  // Everything is acted out at once, before the first picture: it takes about a tenth of a second.
  function cast(id, o, dist, turn) {
    for (const f of people) stage.leave(f.mesh); if (held) { stage.leave(held.mesh); if (held.string) group.remove(held.string); held = null }
    const s = createScene(pack, fx, id, o, dist), G = s.G, used = {}
    people = G.f.map((f) => { const key = f.look + (used[f.look] = (used[f.look] ?? 0) + 1); if (!made.has(key)) { const b = fighter(joints, f.look); b.mesh.matrixAutoUpdate = false; made.set(key, b) } const b = made.get(key); stage.join(b.mesh); return b })
    if (o.arm !== 'none') { held = arms[o.arm] ??= arm(o.arm); stage.join(held.mesh); if (held.string) group.add(held.string) }
    tape = []; let top = 2.2
    while (!G.over && tape.length < 60 * 25) { s.step(); for (const S of G.spells) if (S.kind !== 'bolt' || S.stage === 'cast') top = Math.max(top, S.kind === 'king' ? 3.3 : S.kind === 'grasp' ? 2.9 : S.at[1] + .5 * S.size); tape.push({ clock: G.time, shake: G.shake, spells: G.spells.map(note), bursts: [...G.bursts], rings: [...G.rings], who: G.f.map((f) => ({ x: f.x, y: f.y, z: f.z, yaw: f.yaw, turns: Float32Array.from(f.body.P.turns), hips: [...f.body.P.hips], held: f.held, gone: !!f.gone, hp: f.hp, role: f.role })) }) }
    spans = G.spans.map((m) => ({ ...m, from: m.from / 60, to: Math.min(m.to, tape.length) / 60 }))
    hues = [hue(turn), hue(turn + Math.PI * .94)]
    // The line where the wave will end is seen while the spell is on its way.
    if (o.spread === 'around' && s.kinds === 'attack') { const f = tape[0].who[1], first = tape.findIndex((t) => t.rings.length); if (first > 0) for (let i = 0; i < first; i++) tape[i].rings = [{ at: [f.x, 0, f.z], born: 1e6, radius: o.radius, who: 0 }] }
    // The camera goes along with whoever closes in: his place, evened out over a second and a half.
    const mine = tape[0].who.findIndex((w) => w.role === 'mage'), xs = tape.map((s) => s.who[mine].x), rest = tape[0].who.filter((_, i) => i !== mine).flatMap((w) => [[w.x, 0, w.z], [w.x, top, w.z]])
    tape.forEach((s, i) => { let sum = 0, n = 0; for (let k = -45; k <= 45; k += 5) { sum += xs[Math.min(xs.length - 1, Math.max(0, i + k))]; n++ } s.from = sum / n; s.keep = [...rest, [s.from - .4, 0, s.who[mine].z], [s.from, top, s.who[mine].z]] })
    return tape.length / 60
  }
  const BEFORE = () => { if (current) for (const w of pool.values()) if (w.on) { w.uniforms.uEye.value.copy(stage.camera.position).applyMatrix4(w.back); w.uniforms.uRes.value.set(stage.bend.width, stage.bend.height) } }
  stage.hooks.before = BEFORE
  function draw(t, wall) {
    const s = tape[Math.min(tape.length - 1, Math.max(0, Math.round(t * 60)))]; if (!s) return
    current = s; lights.length = 0
    s.who.forEach((w, i) => { const f = people[i]; spot.makeRotationY(Math.PI / 2 + w.yaw).setPosition(w.x, w.y, w.z); f.mesh.matrix.copy(spot); f.mesh.visible = !w.gone; f.wear(w) })
    if (held) { const on = !s.who.find((w) => w.role === 'mage').gone; held.mesh.visible = on; if (held.string) held.string.visible = on }
    const h = held && s.who.find((w) => w.held)?.held
    if (h) {
      const w = s.who.find((x) => x.held), ahead = V.set(Math.cos(w.yaw), 0, -Math.sin(w.yaw)).clone(), y = new T.Vector3(...h.dir).normalize(), z = ahead.addScaledVector(y, -ahead.dot(y)); if (z.lengthSq() < .01) z.set(0, 1, 0).addScaledVector(y, -y.y); z.normalize()
      M.makeBasis(new T.Vector3().crossVectors(y, z), y, z).setPosition(...h.at); held.mesh.matrix.copy(M); held.mesh.matrixWorldNeedsUpdate = true
      if (held.string) { const P = held.string.geometry.attributes.position, a = new T.Vector3(0, .68, -.17).applyMatrix4(M), b = new T.Vector3(0, -.68, -.17).applyMatrix4(M), m = h.pull ?? a.clone().add(b).multiplyScalar(.5).toArray(); P.setXYZ(0, ...a); P.setXYZ(1, ...m); P.setXYZ(2, ...b); P.needsUpdate = true }
    }
    const used = {}, on = new Set()
    for (const S of s.spells) { const k = used[S.id] = (used[S.id] ?? -1) + 1; on.add(S.id + k); place(S, wear(S.id, k)) }
    for (const [key, w] of pool) if (!on.has(key)) w.show(false)
    bursts.forEach((b, i) => { const e = s.bursts[s.bursts.length - 1 - i], u = b.uniforms; u.age.value = e ? s.clock - e.born : -1; b.mesh.visible = !!e; if (e) { u.at.value.set(...e.at); u.way.value.set(...e.way); u.size.value = e.size } })
    rings.forEach((b, i) => { const e = s.rings[s.rings.length - 1 - i]; b.mesh.visible = !!e; if (!e) return; b.u.age.value = e.born > 1e5 ? -1 : s.clock - e.born; b.u.radius.value = e.radius; b.mesh.position.set(...e.at); b.u.tint.value.set(1, .66, .32).applyMatrix3(hues[e.who]).max(DARK) })
    // Two lamps light the hall: the two strongest spells.
    lights.sort((a, b) => b.power - a.power); [stage.lamp, stage.lampB].forEach((l, i) => { const x = lights[i]; if (!x) { l.w = 0; return } l.set(...x.at, x.power); stage.glow[i].set(...x.colour).applyMatrix3(hues[x.who]).max(DARK) })
    if (stage.mist.on) {
      for (const w of s.who) stage.mist.add([w.x, w.z], [w.x, w.z], .30, .5, 0, .3)
      for (const S of s.spells) if (S.kind !== 'shield' && S.kind !== 'part') spellWakes(stage.mist, { lamp: fx[S.id].lamp, strikes: (d) => fx[S.id].strikes(d / S.size), size: S.size, t: S.T, reach: S.reach, hit: S.hit, at: S.at, yaw: S.yaw, who: lights[0]?.who === S.who ? 0 : 1, broken: S.broken, line: S.kind === 'ray' })
    }
    const q = s.shake * s.shake * .05, a = s.clock * 60
    stage.view.focus = { keep: s.keep, side: .75, sway: [Math.sin(a * 1.9) * q, Math.sin(a * 2.7) * q, 0] }
    stage.draw(.01, wall)
  }
  const DARK = new T.Vector3(.02, .02, .02)
  return {
    cast, draw, get tape() { return tape }, get spans() { return spans }, HP, now: (t) => tape[Math.min(tape.length - 1, Math.max(0, Math.round(t * 60)))],
    close() { for (const f of people) stage.leave(f.mesh); people = []; if (held) { stage.leave(held.mesh); if (held.string) group.remove(held.string); held = null } for (const w of pool.values()) w.show(false); for (const b of [...bursts, ...rings]) b.mesh.visible = false; tape = []; current = null; stage.view.focus = null }, seconds: () => tape.length / 60,
    fit(room) { stage.set('nave', HALL, { target: 'none', ...room }) },
    async warm() { const most = {}; for (const s of tape) { const n = {}; for (const S of s.spells) n[S.id] = (n[S.id] ?? 0) + 1; for (const k in n) most[k] = Math.max(most[k] ?? 0, n[k]) } for (const k in most) for (let i = 0; i < most[k]; i++) wear(k, i); for (const w of pool.values()) if (!w.warm) w.show(true); await stage.warm(); for (const w of pool.values()) w.warm = true }
  }
}
