// Sunblade: one flying sword. White-hot steel with a pale gold edge; it gathers, is fired, strikes, cools and burns away.
// On a person it leaves sparks; a wall or the ground cracks, glows and throws stone and dust.
// Empowered: two more swords split off to its sides and fly straight beside it, harder. (Nine in a fan looked worse.)
// Everything is a function of uTime (0-6 s, in slow motion; PLAY is how long it lasts in a game).
// Metres, y up, the sword flies along +x. See shared.mjs for what the formulas may use.
import { random, mesh, put, card, copies, sparks, lumps, HURT } from './shared.mjs'

// charge: it gathers power first; power: there is an empowered version; hits: what it can strike. All optional.
export const set = 'mage', line = 'blade'
export const PLAY = 2.4, SECONDS = 6, has = { charge: true, power: true, hits: ['person', 'wall', 'ground'] }
// Everything is written for a sword of 1.4 m and shown this much larger. Distances to what is struck stay true metres.
export const size = 1.5
// How far it flies, metres. endless: true for a spell that only stops when it strikes. Out of range it burns away in the air.
export const range = { min: 1, max: 20, endless: false }
const FIRE = 1.25, HOME = -1.34, Y = 1.25, LENGTH = 1.09, SPEED = 9, POWER = 1.7, tau = Math.PI * 2
const COAST = 5, LAST = SPEED * POWER * ((range.max / size - LENGTH + 0.23) / SPEED) ** (1 - 1 / POWER)   // a missed sword slows down from its last speed
const BITE = 0.23                             // how deep the tip goes in
// What stands in the test room for each kind of hit: metres from the hand, and the things there.
export const scenes = { person: { reach: 2.72, stand: [{ kind: 'dummy', x: HOME + 2.72 }, { kind: 'wall', x: HOME + 3.66 }] }, wall: { reach: 3.66, stand: [{ kind: 'wall', x: HOME + 3.66 }] },
  ground: { reach: Y / Math.sin(0.55), aim: -0.55, stand: [{ kind: 'wall', x: HOME + 3.66 }] },
  // From afar, and past everything to the end of its range.
  far: { reach: 12, struck: 'person', view: 'far', stand: [{ kind: 'dummy', x: HOME + 12 }, { kind: 'wall', x: HOME + 14 }] },
  miss: { reach: range.max, struck: 'none', view: 'far', stand: [] } }   // aim: radians up

// The flight every sword spell shares: gathered at the hand, fired at FIRE seconds, faster and faster, stuck by BITE in what it strikes. pull: when it draws back.
export const flight = ({ FIRE, HOME, Y, LENGTH, BITE, SPEED, POWER, COAST, LAST, size, pull, hurts }) => `
#define FIRE ${FIRE.toFixed(3)}
#define HOME (${HOME.toFixed(3)})
#define YY ${Y.toFixed(3)}
#define LAST ${LAST.toFixed(3)}
#define COAST ${COAST.toFixed(1)}
#define TAU 6.28318530718
#define FACE (HOME + uReach)
#define STOP (uReach - ${(LENGTH - BITE).toFixed(3)})
float shot(){ return uTime - FIRE; }
float size(){ return ${size.toFixed(2)}; }
vec3 hand(){ return vec3(HOME, YY, 0.); }
vec4 strikeAt(){ return vec4(FACE, YY, 0., FIRE + pow(STOP/${SPEED.toFixed(2)}, ${(1 / POWER).toFixed(4)})); }
float hit(){ return uTime - strikeAt().w; }
float struck(){ return missed() ? -9. : hit(); }     // stays far before the strike when there is none
bool through(vec3 w){ return !missed() && dot(w - strikeAt().xyz, uNormal) < 0.; }
vec3 drift(float t){ return missed() ? vec3(LAST*(1.-exp(-COAST*max(t,0.)))/COAST, 0., 0.) : vec3(0.,0.,0.); }
// What sticks in a body goes with it when it is thrown back (the dummy leans on its post by the same sum); way -1 undoes it.
vec3 ride(vec3 p, float way){
  if (uHit > .5 || missed() || struck() <= 0.) return p;
  float T = struck(), A = (uHit < -.5 ? .16 : 1.)*(uPower > .5 ? ${(hurts[1]).toFixed(3)} : ${(hurts[0]).toFixed(3)}), low = YY*(1. - 1./${size.toFixed(3)});
  return lean(p - vec3(0.,low,0.), way*${HURT.push.replaceAll('saturate','sat')}, FACE + .13/${size.toFixed(3)}) + vec3(0.,low,0.); }
// Where the guard is: pulled back a little before the shot, then away.
float guard(){
  float dt = shot();
  return HOME - .13*smoothstep(${pull[0].toFixed(2)},${pull[1].toFixed(2)},uTime)*(1.-smoothstep(-.03,.05,dt)) + min(STOP, ${SPEED.toFixed(2)}*pow(max(dt,0.), ${POWER.toFixed(3)})) + .02*exp(-max(struck(),0.)*9.)*sin(max(struck(),0.)*55.) + drift(hit()).x;
}
// Seconds since the guard passed this x.
float passed(float x){
  float on = x - HOME - STOP;
  if (missed() && on > 0.) return hit() + log(max(1.-on*COAST/LAST, .0001))/COAST;
  return shot() - pow(max(x-HOME,0.)/${SPEED.toFixed(2)}, ${(1 / POWER).toFixed(4)});
}
`
const HURTS = [0.45, 1]   // how hard it throws a body back, plain and empowered
export const common = flight({ FIRE, HOME, Y, LENGTH, BITE, SPEED, POWER, COAST, LAST, size, hurts: HURTS, pull: [0.72, 1.16] }) + `
#define BROAD .85
// What the flight does to it: 0 at the hand, 1 from about 10 m on. It gets hotter, its heat is drawn out long and a sharp wave stands at the tip.
float way(){ return smoothstep(1., 7., guard()-HOME); }
float heat(){ return smoothstep(.05,.5,uTime)*(.62 + .38*smoothstep(.7,1.2,uTime) + .9*pulse(shot()-.03,.13) + 1.1*pulse(struck()-.03,.12) + .4*way())*(1. - .72*smoothstep(.12,1.1,hit())); }
// It burns away from the pommel to the tip; 0 whole, 1 gone.
float burn(){ return missed() ? smoothstep(.10,1.10,hit()) : smoothstep(.34,1.20,hit()); }
float wipe(){ return 1.25*smoothstep(.08,.55,uTime); }
float rush(){ return smoothstep(0.,.3,shot())*(1.-smoothstep(0.,.16,hit())); }
// Empowered: swords 1 and 2 split off to both sides while it gathers, then keep their own straight lines.
vec3 lane(float k){
  float out1 = smoothstep(.45,1.05,uTime), side = k*2.-3.;
  return k < .5 ? vec3(0.,0.,0.) : uPower < .5 ? vec3(0.,-50.,0.) : vec3(-.15*out1, side*.30*out1, .10*side*out1);
}
vec3 seat(){
  float shiver = .004*smoothstep(.75,1.2,uTime)*(1.-smoothstep(0.,.04,shot()));
  return vec3(guard() + shiver*sin(uTime*91.), YY + .012*sin(uTime*2.1)*(1.-smoothstep(.9,1.2,uTime)) + shiver*sin(uTime*117.), 0.);
}
`
// The light it throws on what is around it: position, strength.
export const light = `
vec4 lightAt(){ return vec4(guard()+.45, YY, .30, (1.+.6*uPower)*(1.5*heat()*(1.-burn()) + 3.6*pulse(shot()-.045,.10) + 6.*pulse(struck()-.03,.14))); }
`

// What a strike does to the thing struck, for whoever moves the body or breaks the wall: this effect only shows light, sparks and marks.
// react: stagger (steps back), knockdown, stun, burn, none; for walls and ground: crack, break, none. strength 0-1.
// push: along the flight, up; both 0-1. power: what changes in the empowered version.
export const reacts = {   // nothing is struck when it misses
  person: { does: ['stuck', 'push'], react: 'stagger', strength: HURTS[0], push: [1, 0.05], power: { react: 'knockdown', strength: HURTS[1], push: [1, 0.25] } },
  wall: { react: 'crack', strength: 0.5, push: [1, 0], power: { strength: 0.9 } },
  ground: { react: 'crack', strength: 0.5, push: [1, 0], power: { strength: 0.9 } },
}
// When it strikes something this far from the hand, in film seconds; the same sum as strikeAt().
// Struck while the sword still forms: it breaks. Once it has left the hand nobody can call it back.
export const face = [[0, 'focus', .4], [1.0, 'focus', 1], [1.3, 'shout', 1], [1.8, 'shout', .8], [2.8, 'cold', 1], [4.2, 'cold', .8], [5.6, 'calm', 1]]      // the caster's face: second, mood, how strong
export const interrupt = { can: true, pieces: { at: 'vec3(HOME-.30+r.x*1.15, YY+(r.y-.5)*.12, (r.z-.5)*.10)', tint: [1, .62, .20], size: .062, speed: 1.9, count: 210 }, breaks: [{ from: 0, to: FIRE, how: 'fade', show: 0.95 }] }
export const strikes = (reach) => FIRE + (Math.max(reach / size - LENGTH + BITE, 0) / SPEED) ** (1 / POWER)

// The one lamp it gives off, as single expressions: T film seconds, R spell metres to what is struck, H what is struck.
// x: metres from the hand; strength: 1 = the glow of the gathered blade.
export const lamp = { x: `min(${SPEED}*pow(max(T-${FIRE},0), ${POWER}), R-${(LENGTH - BITE).toFixed(2)}) + 0.45`,
  strength: `1.5*saturate(T*2-0.1)*saturate(1.6-(T-${FIRE}-pow((R-${(LENGTH - BITE).toFixed(2)})/${SPEED}, ${(1 / POWER).toFixed(4)}))*1.3) + 3.6*exp(-pow((T-${FIRE}-0.045)/0.10, 2)) + (H < 1.5 ? 6 : 0)*exp(-pow((T-${FIRE}-pow((R-${(LENGTH - BITE).toFixed(2)})/${SPEED}, ${(1 / POWER).toFixed(4)})-0.03)/0.14, 2))`, color: [1, 0.62, 0.28] }

// Where the hand is (zero point), and the two flashes that light the surroundings.
export const origin = [HOME, Y, 0]
export const flashes = [{ at: [HOME, Y, 0.3], time: FIRE + 0.045, width: 0.10, strength: 3.6 }, { strike: true, at: [-0.1, 0, 0.3], time: 0.03, width: 0.14, strength: 6 }]

// A long blade with a ridge and a groove, a guard that sweeps forward, a bound grip and a faceted pommel. The guard is at x = 0.
// Data: part (0 blade, 1 guard, 2 grip, 3 pommel), along, across.
export function sword() {
  const m = mesh()
  const loft = (part, rows) => {
    let last = null
    rows.forEach(([x, ring], i) => {
      const now = ring.map(([y, z, a]) => put(m, [x, y, z], [part, i / (rows.length - 1), a]))
      if (last) now.forEach((B, j) => { const k = (j + 1) % now.length; m.index.push(last[j], now[j], now[k], last[j], now[k], last[k]) })
      last = now
    })
  }
  loft(0, [...Array(41)].map((_, i) => {
    const s = i / 40, end = s > 0.999 ? 0 : 1
    const w = (0.037 - 0.012 * s) * Math.min(1, Math.sqrt(Math.max(0, (1 - s) / 0.13))) * end + 1e-4, d = 0.010 * (1 - 0.55 * s) * Math.min(1, (1 - s) / 0.08) + 1e-4
    const g = s < 0.68 ? 0.45 : 0.45 + 0.55 * Math.min(1, (s - 0.68) / 0.08)
    return [0.02 + s * (LENGTH - 0.02), [[w, 0, 1], [w * 0.55, d * 0.72, 0.55], [w * 0.24, d, 0.24], [0, d * g, 0], [-w * 0.24, d, 0.24], [-w * 0.55, d * 0.72, 0.55],
      [-w, 0, 1], [-w * 0.55, -d * 0.72, 0.55], [-w * 0.24, -d, 0.24], [0, -d * g, 0], [w * 0.24, -d, 0.24], [w * 0.55, -d * 0.72, 0.55]]]
  }))
  let last = null
  for (let i = 0; i <= 32; i++) {            // the arms of the guard
    const v = (i / 32) * 2 - 1, a = Math.abs(v), cap = i % 32 ? 1 : 0.02
    const r = 0.017 - 0.009 * a + 0.010 * Math.exp(-(((a - 0.96) / 0.06) ** 2)) + 0.013 * Math.exp(-((a / 0.13) ** 2))
    const now = [...Array(8)].map((_, j) => put(m, [0.022 * a ** 2 + Math.cos((j / 8) * tau) * r * cap, v * 0.185, Math.sin((j / 8) * tau) * r * 0.85 * cap], [1, a, 0]))
    if (last) now.forEach((B, j) => { const k = (j + 1) % 8; m.index.push(last[j], now[j], now[k], last[j], now[k], last[k]) })
    last = now
  }
  const round = (part, pts, n) => loft(part, pts.map(([x, r]) => [x, [...Array(n)].map((_, j) => [Math.cos((j / n) * tau) * r, Math.sin((j / n) * tau) * r, 0])]))
  round(2, [[-0.015, 0.016], [-0.06, 0.0165], [-0.14, 0.019], [-0.22, 0.0165], [-0.285, 0.014]], 14)
  round(3, [[-0.28, 0.012], [-0.288, 0.021], [-0.298, 0.018], [-0.310, 0.030], [-0.328, 0.036], [-0.346, 0.029], [-0.356, 0.012], [-0.36, 0.001]], 8)
  return m
}

const beside = (k) => [k ? 0.30 : -0.30, k ? 0.10 : -0.10]   // the same places as lane()
function shed() {
  const r = random(11), list = []
  const spark = (born, at, velocity, size, life, heat, strength, gravity, drag) => list.push({ born, at, velocity, size, life, heat, strength, gravity, drag })
  const kind = () => [[0, 3.2], [0.35, 2.5], [0.35, 2.5], [0.75, 1.7]][Math.floor(r() * 4)]
  // Light is drawn in to the guard before the shot.
  for (let i = 0; i < 70; i++) {
    const a = r() * tau, up = (r() - 0.5) * 2, R = 0.35 + 0.55 * r(), life = 0.34 + 0.3 * r(), d = [Math.cos(a) * 0.9, up * 0.8, Math.sin(a) * 0.5]
    spark(0.45 + 0.62 * r() ** 0.8, [HOME - 0.1 + d[0] * R, Y + d[1] * R, d[2] * R], d.map((c) => (-c * R) / life), 0.0035 + 0.003 * r(), life * 1.02, 0.3, 2.0, 0, 0)
  }
  // The burst at the guard: a few long ones, many short ones, thrown back and out.
  for (let i = 0; i < 95; i++) {
    const a = r() * tau, long = i < 14, v = long ? 2.6 + 1.9 * r() : 0.35 + 1.9 * r() ** 2, back = -1.25 + 1.9 * r(), [h, s] = kind()
    spark(FIRE + 0.05 * r(), [HOME + 0.02, Y + 0.02 * (r() - 0.5), 0], [back * v, Math.sin(a) * v, Math.cos(a) * v * 0.7], (long ? 0.009 : 0.006) * (0.6 + 0.8 * r()), (long ? 0.42 : 0.75) * (0.6 + 0.9 * r()), h, s * (0.5 + r()), 0.9, 2.1)
  }
  // Drops shed along the line as the sword passes, carried a little forward, then falling.
  for (let i = 0; i < 520; i++) {
    const x = 0.05 + 24 * r() ** 2.2, a = r() * tau, v = 0.05 + 0.42 * r() ** 2, [h, s] = kind()
    spark(FIRE + (x / SPEED) ** (1 / POWER) + 0.035, [HOME + x - 0.2, Y + 0.02 * (r() - 0.5), 0.02 * (r() - 0.5)], [0.25 + 1.5 * r() ** 2, Math.sin(a) * v + 0.05, Math.cos(a) * v], 0.0035 + 0.0065 * r() ** 2, 0.5 + 1.5 * r(), h, 40 + s * (0.5 + r()), 0.42 + 0.35 * r(), 1.5)
  }
  // The strike: thrown back from the surface in a wide cone.
  for (let i = 0; i < 260; i++) {
    const a = r() * tau, long = i < 60, v = long ? 2.4 + 2.6 * r() : 0.4 + 2.2 * r() ** 2, out = 0.35 + 0.75 * r(), [h, s] = kind()
    spark(0.05 * r(), [-0.01, 0, 0], [-v * (0.25 + 0.8 * r()), Math.sin(a) * v * out, Math.cos(a) * v * out], (long ? 0.009 : 0.006) * (0.6 + 0.8 * r()), (long ? 0.4 : 0.9) * (0.6 + 0.9 * r()), h, 50 + s * (0.6 + r()), 1.3, 2.0)
  }
  // Lances of light out of the strike: few, long, gone at once.
  for (let i = 0; i < 38; i++) {
    const a = r() * tau, v = 2.5 + 9 * r() ** 2, out = 0.55 + 0.6 * r()
    spark(0.012 * r(), [-0.02, 0, 0], [-v * (0.12 + 0.75 * r() ** 2), Math.sin(a) * v * out, Math.cos(a) * v * out], 0.006 + 0.013 * r() ** 2, 0.17 + 0.20 * r(), 0.12, 50 + 3.5 + 2 * r(), 0, 3.4)
  }
  // Empowered: the two others strike as well, and long streaks fly off.
  for (let i = 0; i < 380; i++) {
    const a = r() * tau, long = i < 120, v = long ? 3 + 3.2 * r() : 0.5 + 2.6 * r() ** 2, out = 0.4 + 0.8 * r(), [h, s] = kind(), [ly, lz] = beside(i % 2)
    spark(0.03 * r(), [-0.01, ly, lz], [-v * (0.25 + 0.8 * r()), Math.sin(a) * v * out, Math.cos(a) * v * out], (long ? 0.010 : 0.006) * (0.6 + 0.8 * r()), (long ? 0.45 : 0.9) * (0.6 + 0.9 * r()), h, -50 - s * (0.6 + r()), 1.3, 1.9)
  }
  for (let i = 0; i < 400; i++) {
    const s = r(), [ly, lz] = beside(i % 2)
    spark(0.40 + 0.68 * s + 0.1 * r(), [-1.35 + s * 1.2, ly + 0.05 * (r() - 0.5), lz], [-0.12 + 0.3 * r(), 0.1 + 0.35 * r(), 0.24 * (r() - 0.5)], 0.003 + 0.004 * r(), 0.6 + 0.8 * r(), 0.25 + 0.3 * r(), -11.8, -0.12, 0.8)
  }
  // What the sword turns into: embers that rise off it where it burns.
  for (let i = 0; i < 130; i++) {
    const s = r(), x = -0.34 + s * 1.2
    spark(0.40 + 0.68 * s + 0.1 * r(), [x - 0.86, 0.05 * (r() - 0.5), 0.02 * (r() - 0.5)], [-0.12 + 0.3 * r(), 0.1 + 0.35 * r(), 0.24 * (r() - 0.5)], 0.003 + 0.004 * r(), 0.6 + 0.8 * r(), 0.25 + 0.3 * r(), 11.8, -0.12, 0.8)
  }
  return sparks(list)
}

export function rubble() {
  const r = random(23), list = []
  for (let i = 0; i < 190; i++) {
    const a = r() * tau, big = i < 46, v = (big ? 1.0 : 1.2) + (big ? 1.7 : 3.0) * r() ** 1.5, out = 0.25 + 0.7 * r(), R = 0.03 + 0.26 * r()
    list.push({ at: [-0.02, Math.sin(a) * R, Math.cos(a) * R], born: 0.03 * r(), velocity: [-v * (0.3 + 0.7 * r()), Math.sin(a) * v * out + 0.5, Math.cos(a) * v * out], life: 1.6 + 1.2 * r(),
      spin: [0, 0, 0].map(() => 26 * (r() - 0.5)), size: (big ? 0.040 : 0.013) * (0.6 + 0.9 * r()) })
  }
  return lumps(list, r)
}
// Soft dust: cards thrown off the wall. a: corner x, y, birth, seed; b: velocity, life; c: size.
export function haze() {
  const r = random(5), m = mesh()
  for (let i = 0; i < 13; i++) {
    const a = r() * tau, v = 0.5 + 0.9 * r(), d = [-v * (0.5 + 0.6 * r()), Math.sin(a) * v * 0.7 + 0.05, Math.cos(a) * v * 0.7, 1.1 + 1.0 * r()], seed = 3 + 9 * r(), size = 0.20 + 0.18 * r()
    const n = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, y]) => put(m, [-0.05, 0, 0], [x, y, 0.02 * i, seed, ...d, size]))
    m.index.push(n[0], n[1], n[2], n[0], n[2], n[3])
  }
  return m
}

// The sheet of air at the point: x from the point backwards 0-1, y the angle around it; a: which of the two sheets; c: which sword.
export function bow(swords = 3) {
  const one = mesh(), A = 48, S = 12
  for (let k = 0; k < 2; k++) {
    const first = one.position.length / 3
    for (let i = 0; i <= S; i++) for (let j = 0; j <= A; j++) put(one, [(i / S) ** 1.3, (j / A) * tau, 0], [k])
    for (let i = 0; i < S; i++) for (let j = 0; j < A; j++) { const n = first + i * (A + 1) + j; one.index.push(n, n + A + 1, n + A + 2, n, n + A + 2, n + 1) }
  }
  return copies(one, swords)
}

// Keep it light: a layer that shows nothing now goes out of sight in place (no picture points at all), and look returns before the noise where nothing can show.
// Each layer: a mesh, where its points go (place) and what they look like (look). blend: solid, add, over (covers what is behind; colour already times its alpha), or air (metres the picture behind is shifted).
export const layers = [
  { name: 'Sword', blend: 'solid', mesh: copies(sword(), 3), place: `
    if (burn() >= 1.) return vec3(0.,-50.,0.);
    float roll = .16*sin(uTime*1.4);
    return ride(seat() + lane(cc.x) + vec3(p.x, cos(roll)*p.y - sin(roll)*p.z, sin(roll)*p.y + cos(roll)*p.z), 1.);`, look: `
    vec3 n = normalize(cross(dFdx(world), dFdy(world)) + vec3(0.,0.,.000001)), eye = normalize(uEye - world);
    if (dot(n, eye) < 0.) n = -n;
    if (through(ride(world, -1.))) return vec4(0.,0.,0.,0.);
    float left = 1.;
    if (burn() > 0.) { left = (p.x+.36)/1.24 + .16*(fbm(p.xy*22.+20.)-.5) - (burn()*1.3-.12); if (left < 0.) return vec4(0.,0.,0.,0.); }
    if (uTime < .3) { if (fbm(p.xy*17.+50.) > .12 + uTime*3.) return vec4(0.,0.,0.,0.); }     // it knits together out of nothing
    vec3 ember = vec3(1.,.42,.10)*exp(-left*26.)*5.*step(.001,burn());
    float h = heat(), s = a.y, e = abs(a.z), rim = pow(1.-abs(dot(n,eye)), 3.);
    if (a.x < .5) {
      // It lights from the guard to the tip.
      float w = wipe(), on = smoothstep(s-.10, s+.02, w), front = bell((w-s-.01)*22.)*step(w,1.05);
      float flow = fbm(vec2(s*5.-uTime*5.5+40., p.y*26.+9.)), fine = fbm(vec2(s*24.-uTime*13.+90., p.y*70.+13.));
      float fuller = bell(e*4.2)*(1.-smoothstep(.62,.80,s)), edge = smoothstep(.62,1.,e);
      vec3 c = mix(vec3(1.,.80,.50), vec3(1.,.93,.80), smoothstep(.1,.6,e))*(.85+.95*flow*flow);
      c *= 1.-.88*fuller*(1.-.35*fine);
      c += vec3(1.,.66,.26)*edge*.9 + vec3(1.,.84,.55)*pow(fine,3.)*1.5;
      c = mix(c, (.35+.65*flow)*mix(vec3(1.7,.62,.16), vec3(1.1,.20,.03), smoothstep(.5,1.4,hit())), smoothstep(.10,.75,hit()));
      return vec4(c*h*1.7*on + vec3(1.,.8,.5)*front*5. + ember, on < .01 ? 0. : 1.);
    }
    // Dark steel, lit by its own blade.
    float wear = fbm(p.xy*34.+20.), key = max(0.,dot(n,normalize(vec3(-.35,.8,.5)))), warm = max(0.,dot(n,normalize(vec3(1.,0.,.25))));
    float near = exp(-6.*max(0.,-p.x));
    vec3 base = (a.x > 1.5 && a.x < 2.5) ? vec3(.045,.032,.026) : vec3(.30,.185,.065);
    vec3 c = base*(.10+.34*key)*(.7+.6*wear) + base*vec3(1.,.62,.28)*(.45+warm)*near*3.4*h + vec3(1.,.70,.36)*rim*(.16+.55*near*h);
    if (a.x > 1.5 && a.x < 2.5) c *= .45+.55*smoothstep(-.4,.5,sin(p.x*150.+p.y*30.));
    return vec4(c*smoothstep(0.,.25,uTime) + ember*.3, 1.);` },

  // Heat that streams off the blade; longer and more torn as it flies faster.
  { name: 'Aura', blend: 'add', mesh: copies(card(-3.6, -0.37, 1.35, 0.37, 10), 3), place: `if (hit() > .7) return vec3(0.,-50.,0.); return ride(along(vec3(seat().x, seat().y, 0.) + lane(cc.x), p.xy), 1.);`, look: `
    float x = p.x, k = rush(), back = 1. + 2.2*k + 4.5*k*way(), d = abs(p.y), wave = way()*k;
    if ((wave < .002 && (d > .36 || x < -.42*back)) || (k < .01 && d > .28)) return vec4(0.,0.,0.,1.);
    if (through(ride(world, -1.))) return vec4(0.,0.,0.,1.);
    float tear = fbm(vec2(x*3.6 + uTime*(3.+9.*k) + 20., p.y*9.+uTime*.6+9.)), wisp = ridges(vec2(x*2.2+uTime*(2.4+7.*k)+20., p.y*15.+9.));
    float wide = (.030 + .030*tear + .040*k*tear)*(1.-smoothstep(.80,1.11,x))*smoothstep(-.42*back, .05, x);
    float body = exp(-d*d/(wide*wide+.00001)), strands = pow(wisp,7.)*exp(-d*d/(wide*wide*4.+.00001));
    // The wave at the tip: two thin lines swept back, only once it is fast.
    float s = 1.17-x, sweep = .26*pow(max(s,0.), .62); vec3 bow = vec3(0.,0.,0.);
    if (s > 0. && wave > .002) bow = vec3(1.,.74,.42)*bell((d-sweep)/(.0045+.012*s))*exp(-s*2.6)*(.55+.9*fbm(vec2(s*9.-uTime*20.+200., 3.)))*1.5*wave;
    // Seen along the flight these thin sheets would only be a tangle, so they fade.
    float aside = smoothstep(.14, .42, length(cross(normalize(uEye-world), vec3(1.,0.,0.)))); bow *= aside; strands *= aside;
    float ends = max(max(.12-x, x-.90), 0.), halo = exp(-(d*d+ends*ends)/.010);
    vec3 c = vec3(1.,.50,.14)*body*.75 + vec3(1.,.70,.34)*strands*(.16+1.0*k);
    return vec4(c*heat()*smoothstep(x-.12, x+.02, wipe())*(1.-smoothstep(.1,.7,hit()))*smoothstep(.002,.014,wide)*(1.-smoothstep(.20,.36,d)) + bow + vec3(1.,.50,.14)*halo*.55*heat()*smoothstep(.1,.9,wipe())*(1.-smoothstep(.1,.7,hit())), 1.);` },

  // The air it cuts through, thrown aside like water from the bow of a ship: tight at the point, flaring out and curling over at the torn edge.
  { name: 'Bow', blend: 'add', mesh: bow(), place: `
    if (shot() < 0. || hit() > .07) return vec3(0.,-50.,0.);
    float s = p.x, k = a.x, slam = ease(max(struck(),0.)/.16), open = (.30+.70*ease(shot()/.32))*(1.+.35*slam)*BROAD;
    float torn = 1. + .16*s*s*(sin(p.y*5.+uTime*13.+k*2.) + sin(p.y*3.-uTime*8.) + .6*sin(p.y*11.+uTime*17.));
    float r = open*(.014+.02*k + .11*s + (.27+.12*k)*pow(s,2.4))*torn;
    return seat() + lane(cc.x) + vec3(1.12 - .50*k - (1.05*s - .24*pow(s,5.))*(1.-.65*slam), r*sin(p.y), r*cos(p.y));`, look: `
    float k = rush()*(1.-smoothstep(0.,.07,hit()))*(.45+.55*way());
    if (k < .003 || through(world)) return vec4(0.,0.,0.,1.);
    float s = sat(p.x), cy = cos(p.y), sy = sin(p.y);
    vec3 n = normalize(vec3(.12+.75*pow(s,1.4), sy, cy)), eye = normalize(uEye - world);
    float rim = pow(1.-abs(dot(n,eye)), 2.5);
    // Fine threads that run back along the sheet, tearing into spray towards its edge.
    float run = pow(ridges(vec2(cy*7.+20., sy*7. + s*1.1 - uTime*2.4 + 90.)), 6.), thin = pow(ridges(vec2(cy*17.+40., sy*17. + s*2.2 - uTime*5. + 120.)), 4.);
    float torn = fbm(vec2(cy*8.+30., sy*8. + s*2. - uTime*6. + 120.)), edge = 1.-smoothstep(.30+.75*torn, .62+.75*torn, s);
    vec3 c = vec3(1.,.93,.82)*(rim*(.10+.8*run+.5*thin) + (.42*run + .30*thin)*smoothstep(.05,.6,s)) + vec3(1.,.66,.30)*exp(-s*11.)*1.8;
    // It goes to the left and right, as water does.
    return vec4(c*k*edge*(.10+.90*pow(abs(cy)+.0001,1.6))*(a.x < .5 ? .75 : .42), 1.);` },

  // What the blade leaves in the air: a hair-thin line that frays, tears and cools.
  { name: 'Wake', blend: 'add', mesh: copies(card(HOME - 0.1, -0.3, HOME + 25, 0.3, 60), 3), place: `if (shot() < 0.) return vec3(0.,-50.,0.); return along(vec3(0.,YY,0.) + lane(cc.x)*vec3(0.,1.,1.), vec2(min(p.x, guard()+.6), p.y));`, look: `
    float x = p.x, y = p.y, age = passed(x + .30);
    if (age < 0. || x < HOME-.05 || x > HOME+STOP-.30+drift(9.).x) return vec4(0.,0.,0.,1.);
    float fray = age*age*.55;
    if (age > 2.05 || abs(y) > .13 + .18*age + .13*fray) return vec4(0.,0.,0.,1.);
    float n = fbm(vec2(x*2.6+30., 4.)), life = 1.-smoothstep(.25, 1.75, age + .55*(n-.45));
    float gap = smoothstep(.30, .40, fbm(vec2(x*3.1+37., age*.5)) + .42*(1.-smoothstep(.15,1.35,age))), fresh = exp(-age*7.);
    vec3 c = cooling(sat(age*.75))*bell(y/(.0060+.020*fresh))*(3.+10.*fresh)*gap;
    for (int i=0; i<4; i++) {
      float k = float(i), at = k*1.7+x*(3.6+k*.7), shown = smoothstep(.42,.58, fbm(vec2(x*4.+k*13.+30., k+age*.7)));
      if (shown <= 0.) continue;
      float path = sin(at)*(.010+.034*fray*(1.+k*.5)) + (fbm(vec2(x*5.+k*9.+30., age*1.1))-.5)*.09*fray;
      c += cooling(sat(age*.85+.1*k))*bell((y-path)/.0028)*(.22+2.2*fresh)*shown;
    }
    c += vec3(1.,.52,.18)*bell(y/(.050+.07*age))*fresh*1.5;
    return vec4(c*life*smoothstep(HOME-.05,HOME+.10,x)*mix(1., 1.-smoothstep(-.90,-.02, x-min(guard()+.6, HOME+STOP-.30+drift(9.).x)), step(0.,struck())), 1.);` },

  // The wall splits where the tip goes in: jagged lines run out, glow, cool and stay dark. Lies on the wall, across the flight.
  { name: 'Crack', blend: 'over', mesh: card(-1.25, -1.25, 1.25, 1.25), place: `if (!hard() || hit() < 0. || hit() > 2.9) return vec3(0.,-50.,0.); return strikeAt().xyz + onSurface(vec3(-.012, p.y, p.x));`, look: `
    float t = hit(), r = length(p.xy), at = atan(p.y,p.x);
    if (t < 0. || r > 1.24) return vec4(0.,0.,0.,0.);
    float size = (.86+.28*uPower)*ease(t/.12) + .0001;
    if (r > size*1.3 + .2) return vec4(0.,0.,0.,0.);
    float web = 0., bend = (fbm(p.xy*4.+20.)-.5)*.75 + (noise2(p.xy*13.+40.)-.5)*.22;
    for (int i=0; i<9; i++) {
      float k = float(i), go = k*.698 + 1.1*hash(vec2(k+1.,3.)) + bend*smoothstep(.03,.3,r), far = size*(.45+.75*hash(vec2(k+2.,7.)));
      float off = abs(sin((at-go)*.5))*2.*r, w = .020*(1.-r/far);
      if (r < far) web = max(web, 1.-smoothstep(w*.45, w+.0012, off));
    }
    // Short cracks join the long ones around the middle.
    float loops = abs(r - size*(.27+.09*sin(at*5.+3.)+.10*fbm(vec2(at*2.+20.,4.)))), chip = (1.-smoothstep(.002,.006,loops))*step(.45, noise2(vec2(at*2.5+20.,9.)));
    web = max(max(web, chip), 1.-smoothstep(.085,.11, r + .06*(fbm(p.xy*30.+20.)-.5)));
    float hot = 1.5*exp(-t*1.5)*(1.-smoothstep(0.,size*(1.1-.35*sat(t)),r)), gone = 1.-smoothstep(2.0,2.9,t);
    float soot = .55*exp(-r*r/(.10*(.3+size)))*(.6+.6*fbm(p.xy*11.+20.))*smoothstep(0.,.08,t);
    vec3 fire = cooling(sat(t*.55+r*.6))*web*hot*5. + vec3(1.,.34,.07)*exp(-r*r/.05)*exp(-t*3.)*1.2;
    return vec4(fire + vec3(.010,.009,.008)*web*gone, sat(web*.93 + soot)*gone);` },

  { name: 'Rubble', blend: 'solid', mesh: rubble(), place: `
    float t = hit() - a.w;
    if (!hard() || t < 0. || t > b.w) return vec3(0.,-50.,0.);
    vec3 at = strikeAt().xyz + onSurface(p + b.xyz*t*(1.-.12*t)) + uDown*(2.1*t*t), axis = normalize(cc.xyz);
    float turn = length(cc.xyz)*min(t, .75), size = cc.w*(1.+.35*uPower)*(1.-smoothstep(b.w-.35,b.w,t));
    at -= uDown*max(0., .012 - above(at));
    return at + (a.xyz*cos(turn) + cross(axis,a.xyz)*sin(turn) + axis*dot(axis,a.xyz)*(1.-cos(turn)))*size;`, look: `
    float t = hit() - a.w;
    if (!hard() || t < 0. || t > b.w) return vec4(0.,0.,0.,0.);
    vec3 n = normalize(cross(dFdx(world), dFdy(world)) + vec3(0.,0.,.000001));
    if (dot(n, uEye - world) < 0.) n = -n;
    float key = .25+.75*max(0.,dot(n,normalize(vec3(-.3,0.,.5) - uDown*.8))), warm = max(0., dot(n, normalize(strikeAt().xyz - world + uNormal*.2)));
    float rough = fbm(p.xy*9. + world.xy*26. + world.z*19. + 60.);
    return vec4(vec3(.105,.10,.095)*key*(.35+1.1*rough) + vec3(1.,.55,.2)*warm*pulse(hit()-.03,.16)*1.2 + cooling(sat(.25+t*1.4))*smoothstep(.50,.72, rough + .12*hash(b.xy*7.))*exp(-t*2.0)*1.6, 1.);` },

  { name: 'Dust', blend: 'over', mesh: haze(), place: `
    float t = hit() - a.z;
    if (!hard() || t < 0. || t > b.w) return vec3(0.,-50.,0.);
    return facing(strikeAt().xyz + onSurface(p + b.xyz*(1.-exp(-t*2.6))*.77), a.xy*cc.x*(.5+1.5*ease(t/b.w)));`, look: `
    float t = hit() - a.z, age = t/b.w;
    if (!hard() || t < 0. || age > 1.) return vec4(0.,0.,0.,0.);
    float d = length(a.xy); if (d > .98) return vec4(0.,0.,0.,0.);
    float n = fbm(a.xy*1.7+a.w+vec2(0.,-t*.25)+20.), puff = smoothstep(.36,.80, n + .42*(1.-d))*(1.-smoothstep(.55,.98,d));
    float alpha = .60*puff*smoothstep(0.,.05,t)*pow(1.-age,1.6);
    return vec4((vec3(.170,.162,.152)*(.7+.6*n) + vec3(1.,.50,.18)*.45*pulse(hit()-.03,.20))*alpha, alpha);` },

  // The push of the shot: a thin broken ring that opens around the guard, across the flight.
  { name: 'Ring', blend: 'add', mesh: card(-1.7, -1.7, 1.7, 1.7), place: `if (shot() < 0. || struck() > .6 || (struck() < 0. && shot() > .7)) return vec3(0.,-50.,0.); if (struck() >= 0.) return strikeAt().xyz + onSurface(vec3(-.03, p.y, p.x)); return vec3(HOME+.02+.40*p.x, YY+p.y, .92*p.x);`, look: `
    float s = step(0.,struck()), dt = mix(shot(), struck(), s), r = length(p.xy), at = atan(p.y,p.x), R = ease(dt/.34)*mix(.50,.95,s)*(1.+.45*uPower);
    if (r > R + .04 + .10*max(dt,0.)) return vec4(0.,0.,0.,1.);
    float broken = smoothstep(.42,.66, fbm(vec2(at*2.1+20., max(dt,0.)*1.5)) + .22*exp(-dt*12.)), w = .010+.030*max(dt,0.);
    float k = bell((r-R)/w) + .16*exp(-max(0.,R-r)*11.)*step(r,R);
    return vec4(cooling(sat(dt*2.))*k*broken*mix(2.2,1.2,s)*exp(-dt*mix(9.,13.,s))*step(0.,dt), 1.);` },

  { name: 'Flash', blend: 'add', glare: true, mesh: card(-1, -1, 1, 1), place: `
    if (uTime < .7 || struck() > .4 || (shot() > .45 && struck() < -.06)) return vec3(0.,-50.,0.);
    float s = pulse(shot()-.045,.085), k = pulse(struck()-.035,.09), on = step(-.06,struck());
    vec3 at = mix(vec3(HOME+.02+.4*(guard()-HOME)*step(FIRE,uTime), YY, .06), vec3(FACE-.05, YY, .06), on);
    return facing(at, p.xy*mix(.62+.25*s, (1.25+.55*k)*(1.+.30*uPower), on));`, look: `
    float gather = smoothstep(.7,1.2,uTime)*(1.-smoothstep(0.,.03,shot()));
    return vec4(streak(p.xy, vec3(1.,.66,.28))*(3.*pulse(shot()-.045,.12)*(1.-step(-.06,struck())) + 4.*pulse(struck()-.035,.12)*step(-.06,struck()) + .35*gather) + star(p.xy, .21, mix(1.25,.7,step(-.06,struck())), vec3(1.,.66,.28))*(mix(3.*pulse(shot()-.045,.095), 3.*pulse(struck()-.03,.075), step(-.06,struck())) + .16*gather), 1.);` },

  { name: 'Sparks', blend: 'add', mesh: shed(), place: `return sparkPlace(p, a, b, cc, 4.2);`, look: `return vec4(sparkLight(a, b, cc), 1.);` },

  // Bent air: a shell pushed off the blade and a wedge that closes behind the pommel. Written as a height, its slope moves the picture.
  { name: 'Air', blend: 'air', mesh: card(HOME - 1.1, -1.4, HOME + 26, 1.4, 60), place: `if (shot() < 0. || hit() > 2.9) return vec3(0.,-50.,0.); return along(vec3(0.,YY,-.02), vec2(min(p.x, min(guard()+2.1, FACE+.5)), p.y));`, extra: `
    float packet(float d, float w){ return bell(d/w)*cos(d/w*2.6); }
    float height(vec2 p){
      float dt = shot(), h = 0., tail = guard() - .36;
      if (dt < 0.) return 0.;
      // The shell rides with the blade while it grows, then stays behind and thins out.
      float ride = HOME+.52 + min(tail+.36-HOME, .55*(1.-exp(-dt*4.)) + dt*.30), grow = ease(dt/.95);
      vec2 q = vec2((p.x-ride)/(.52+.72*grow), p.y/(.10+.62*grow));
      float r = length(q);
      if (r < 1.7) { float ang = atan(q.y,q.x), wob = .04*sin(ang*3.+dt*4.) + .05*(noise2(q*1.6+dt+20.)-.5);
      h += .55*(packet(r-1.+wob,.17) + .5*packet(r-.66+wob,.14))*exp(-dt*1.55)*smoothstep(0.,.10,dt)*(.55+.45*abs(q.y)); }
      // The wedge: what the pommel left at x opens with its own age.
      float s = tail - p.x, x = p.x, age = passed(x+.36);
      if (s > 0. && age > 0. && x > HOME-1.0) {
        float open = .012 + .50*(1.-exp(-age*1.35));
        if (abs(p.y) > open*1.15 + .25 + .2*age) open = 0.;
        if (open > 0.) {
        float d = abs(p.y) - open*(.92+.16*noise2(vec2(x*1.7+20.,1.)));
        float keep = exp(-age*1.7)*smoothstep(0.,.10,s)*smoothstep(HOME-.95,HOME-.1,x);
        h += 1.5*packet(d,.075+.06*age)*keep;
        h += .42*sin((s*11.-dt*3.)+2.2*noise2(p*2.1+20.)+9.*abs(p.y))*bell(p.y/(open*.8+.02))*keep*smoothstep(0.,.4,s); }
      }
      // Waves off the point, as from the bow of a ship: a steep crest that runs out to both sides and smaller ones in its lee. They keep going after it has passed.
      float cut = passed(p.x - ${(LENGTH - 0.02).toFixed(2)});
      if (cut > 0. && p.x > HOME-.05 && p.x < guard()+1.12 + drift(9.).x) {
        float side = .012 + .95*(1.-exp(-cut*2.6)), d = side - abs(p.y), keep = exp(-cut*1.7)*smoothstep(HOME-.05,HOME+.35,p.x)*(.5+.5*way());
        h += (3.4*packet(d, .030+.085*cut) + (d > 0. ? 1.1*sin(d*52./(1.+2.*cut))*exp(-d*7.) : 0.))*keep;
      }
      // The strike sends one round front back along the way it came.
      float kt = struck();
      if (kt > 0.) h += (1.5+.7*uPower)*packet(length(p-vec2(FACE,0.)) - .95*ease(kt/.8) - .03, .085+.05*kt)*exp(-kt*2.4)*smoothstep(0.,.05,kt);
      return h;
    }`, look: `
    vec2 q = p.xy;
    float h = height(q);
    vec2 g = vec2(height(q+vec2(.008,0.))-h, height(q+vec2(0.,.008))-h)/.008;
    return vec4(clamp(-g*.0105, -.12, .12)*(missed() ? 1. : 1.-smoothstep(FACE-.05,FACE,p.x)), 0., 1.);` }
]
