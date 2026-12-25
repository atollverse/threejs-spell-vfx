// Red Grasp: a grip of the will. Dark cords of force knot in front of the hand, shoot out, close around a body, squeeze, lift it and slam it down.
// Empowered: it is slammed twice, the second time higher and harder. On a wall or the ground the cords claw in and tear stones out. Nothing there: they close on air and fray.
// Metres, y up, it flies along +x. See shared.mjs for what the formulas may use, sunblade.mjs for the simplest example.
import { random, mesh, put, card, sparks, lumps } from './shared.mjs'

export const set = 'mage', line = 'will'
export const PLAY = 2.9, SECONDS = 7, has = { charge: true, power: true, hits: ['person', 'wall', 'ground'] }
export const range = { min: 2, max: 12, endless: false }
const FIRE = 1.35, HOME = -1.34, Y = 1.25, SPEED = 9, POWER = 0.6, STRANDS = 7, tau = Math.PI * 2, AIM = 0.4
export const scenes = { person: { reach: 3.1, stand: [{ kind: 'dummy', x: HOME + 3.1 }, { kind: 'wall', x: HOME + 5.2 }] }, wall: { reach: 3.66, stand: [{ kind: 'wall', x: HOME + 3.66 }] },
  ground: { reach: Y / Math.sin(AIM), aim: -AIM, stand: [{ kind: 'wall', x: HOME + 5.2 }] },
  far: { reach: 10, struck: 'person', view: 'far', stand: [{ kind: 'dummy', x: HOME + 10 }, { kind: 'wall', x: HOME + 13 }] },
  miss: { reach: range.max, struck: 'none', view: 'far', stand: [] } }

// How high the body hangs, T film seconds after the grip closes: plain and empowered. The dummy and the cords follow the same sum.
const s01 = (a, b) => `pow(saturate((T-${a})/${(b - a).toFixed(3)}),2.0)*(3.0-2.0*saturate((T-${a})/${(b - a).toFixed(3)}))`
const DOWN = [2.02, 2.82], FIRST = 1.52
const LIFT = [`1.0*${s01(0.85, 1.5)}*(1.0-pow(saturate((T-1.84)/0.18),2.0))`,
  `(0.9*${s01(0.75, 1.15)}*(1.0-pow(saturate((T-1.36)/0.16),2.0))*(T < 1.6 ? 1.0 : 0.0) + 1.3*${s01(1.65, 2.35)}*(1.0-pow(saturate((T-2.66)/0.16),2.0)))`]
export const sums = [{ lift: LIFT[0] }, { lift: LIFT[1] }]
const glsl = (s) => s.replaceAll('saturate', 'sat')

export const common = `
#define FIRE ${FIRE.toFixed(3)}
#define HOME (${HOME.toFixed(3)})
#define YY ${Y.toFixed(3)}
#define TAU 6.28318530718
#define FACE (HOME + uReach)
#define MID (FACE + .13)
#define COUNT ${STRANDS.toFixed(1)}
float shot(){ return uTime - FIRE; }
float size(){ return 1.; }
vec3 hand(){ return vec3(HOME, YY, 0.); }
vec4 strikeAt(){ return vec4(FACE, YY, 0., FIRE + pow(uReach/${SPEED.toFixed(2)}, ${POWER.toFixed(3)})); }
float hit(){ return uTime - strikeAt().w; }
vec3 drift(float t){ return vec3(0.,0.,0.); }
float raise(){ float T = max(hit(), 0.); if (uHit > .5) return 0.; return uPower > .5 ? ${glsl(LIFT[1])} : ${glsl(LIFT[0])}; }
float over(){ return hit() - (missed() ? .60 : hard() ? 1.0 : uPower > .5 ? ${DOWN[1]} : ${DOWN[0]}); }        // since the end of the grip
float slam(){ return missed() ? -9. : uHit < .5 && uPower > .5 && hit() < ${DOWN[1] - 0.02} ? hit() - ${FIRST} : over(); }   // since the last blow on the ground
float squeeze(){ return missed() ? 0. : pulse(hit()-.72, .10); }
float might(){ return smoothstep(.10,.8,uTime)*(.30 + .70*smoothstep(.45,1.28,uTime) + .8*pulse(shot(),.12) + .8*squeeze() + .8*pulse(slam()-.03,.12))*(1.-smoothstep(.15,1.1,over())); }
vec3 blood(float k){ return mix(mix(vec3(1.,.60,.50), vec3(.95,.022,.020), smoothstep(0.,.38,k)), vec3(.22,.002,.008), smoothstep(.42,1.,k)); }    // white hot, crimson, nearly black
// Where the blow lands, and the way out of that surface.
vec3 site(){ if (hard()) return strikeAt().xyz; vec3 c = vec3(MID, YY, 0.); return c + uDown*above(c); }
vec3 outward(){ return hard() ? uNormal : -uDown; }
vec3 flat1(vec2 q){ vec3 n = outward(), t = normalize(cross(n, vec3(0.,0.,1.))); return t*q.x + vec3(0.,0.,1.)*q.y; }
vec3 heart(){ return uHit < .5 ? vec3(MID, YY-.28+raise(), 0.) : strikeAt().xyz + uNormal*(hard() ? .22 : 0.); }     // the middle of the grip
// The knot before the hand: every cord runs from its middle out to the rim and back, all wound the same way.
vec3 knot(float u, float k){
  float R = (.33 + .05*sin(uTime*5.)*smoothstep(.5,1.,uTime))*(.25+.75*smoothstep(0.,1.0,uTime))*(1.-.36*smoothstep(1.02,1.30,uTime)), turn = k*TAU/COUNT + u*3.4 - uTime*2.2 - 2.6*smoothstep(.6,1.35,uTime);
  float r = R*pow(max(sin(3.14159*u),0.),.75)*(1.+.10*sin(k*4.+uTime*3.)), deep = R*.62*cos(3.14159*u);
  return vec3(HOME + .25*deep + r*cos(turn)*.92, YY + r*sin(turn), deep + .25*r*cos(turn)); }
// The grip: around a body from the hips to the head, over a wall like a claw, or closed on nothing.
vec3 grip(float v, float k){
  if (k - 2.*floor(k*.5) > .5) v = 1. - v;        // half of them wind down from the head, half up from the hips
  float h = hit(), tight = smoothstep(.25,.72,h), wob = sin(v*9.+k*2.7+uTime*3.);
  if (hard()) {
    float pull = smoothstep(.62,.98,h), r = (.10 + .95*v)*(1.-.45*pull), at = k*TAU/COUNT + 1.1*v + .25*wob*v;
    return strikeAt().xyz + onSurface(vec3(-.05 - .16*sin(3.14159*v)*(1.-tight*.5) - .42*pull*(1.-v), cos(at)*r, sin(at)*r)); }
  float round1 = sqrt(max(1.-pow(abs(2.*v-1.),2.4), 0.)), r = (uHit > .5 ? .34 : .28 + .32*round1)*(1.35 - .55*tight - .08*squeeze()) + .025*wob, at = k*TAU/COUNT + v*5.2 + uTime*1.1 + 3.14;
  float tall = uHit > .5 ? .7 : 1.62;
  return heart() + vec3(cos(at)*r*(.45+.55*round1), (v-.5)*tall*(1.-.10*tight), sin(at)*r*(.45+.55*round1)); }
// The whole way of a cord: q 0-1 through the air, 1-2 around what it holds.
vec3 course(float q, float k){
  if (q > 1.) return grip(q-1., k);
  float at = k*2.4 + .6, belly = sin(3.14159*pow(q,1.5))*min(.42, .08*uReach+.08), w = sin(q*(5.+uReach)+k*3.-uTime*7.)*.05*sin(3.14159*q);
  return mix(hand(), grip(0.,k), q) + vec3(0., cos(at)*belly + w, sin(at)*belly + .8*w); }
vec3 cord(float u, float k){
  float late = .05*hash(vec2(k+1.,3.)), go = sat((shot()-late)/(strikeAt().w-FIRE)), h = hit()-late, head = go*go*(1.6-.6*go) + ease(h/.42)*step(0.,h), tail = smoothstep(.06,.62,h);
  vec3 way = course(mix(tail, max(head,tail+.002), u), k);
  vec3 c = mix(knot(u,k), way, smoothstep(0.,.20,shot()-late));
  float o = max(over(),0.);
  if (o > 0.) {
    // It bursts and frays: thrown out low, its ends whipping up.
    float a = k*TAU/COUNT + u*2.2, wide = ease(o/.5);
    vec3 s = site() + flat1(vec2(cos(a),sin(a))*(.22+.75*wide*(.5+.5*hash(vec2(k,7.))))*(.4+.6*u)) + outward()*(.03 + (1.5-.5*wide)*u*u*(.35+.65*hash(vec2(k+3.,5.)))*exp(-o*.6));
    s += vec3(sin(u*13.+k*5.+uTime*4.), sin(u*11.+k*3.-uTime*3.), cos(u*12.+k*4.+uTime*3.5))*.09*u*(1.+o);
    c = missed() ? c + vec3(sin(u*9.+k*5.), sin(u*8.+k*2.), cos(u*9.+k*3.))*.35*wide : mix(c, s, smoothstep(0.,.16,o)); }
  return c; }
float girth(float u, float k){
  float ends = smoothstep(0.,.10,u)*(1.-smoothstep(.80,1.,u)), flight = smoothstep(0.,.2,shot());
  return (.050 + .026*hash(vec2(k,1.)))*mix(1., .85 + .25*sin(u*17.-uTime*9.+k), flight)*(.12+.88*ends)*ease((uTime-.05)*2.2)*(1.+.30*uPower*smoothstep(.7,1.3,uTime))*(1.-.75*smoothstep(0.,.8,over())); }
float fray(float u, float k){ return smoothstep(.10+.35*hash(vec2(k,2.)), 1.0+.5*hash(vec2(k,2.)), over()) ; }
`
export const light = `
vec4 lightAt(){ float s = smoothstep(0.,1.,sat(shot()/(strikeAt().w-FIRE))); vec3 c = mix(hand()+vec3(0.,0.,.25), heart()+vec3(-.45,0.,.35)*(hard() ? 0. : 1.), s);
  return vec4(c, 3.2*might() + 10.*pulse(shot()-.03,.12) + 11.*squeeze() + (missed() ? 0. : 22.)*pulse(max(slam()-.03,0.),.20)*step(0.,slam())); }
`
export const reacts = {
  person: { does: ['lift'], react: 'lifted', strength: 0.7, push: [0, 0.6], power: { strength: 1, push: [0, 1] } },     // held, lifted, slammed: the body follows sums
  wall: { react: 'crack', strength: 0.5, push: [-0.4, 0], power: { react: 'break', strength: 0.9 } },
  ground: { react: 'crack', strength: 0.5, push: [-0.4, 0], power: { react: 'break', strength: 0.9 } },
}
// Held by the hand until the last slam: strike the caster and the one in its grip is free.
export const face = [[0, 'cold', .7], [1.1, 'contempt', .6], [1.5, 'contempt', 1], [2.6, 'strain', .6], [3.6, 'contempt', 1], [5.4, 'cold', .7], [6.6, 'calm', 1]]      // the caster's face: second, mood, how strong
export const interrupt = { can: true, pieces: { at: '(uTime < strikeAt().w ? hand() : heart()) + vec3(cos(r.x*TAU), 0., sin(r.x*TAU))*.36*(uTime < strikeAt().w ? .5 : 1.) + vec3(0.,(r.y-.5)*(uTime < strikeAt().w ? .3 : 1.3),0.)', tint: [1, .05, .035], size: .085, speed: 2.2, count: 260 }, breaks: [{ from: 0, to: `${FIRE}+pow(R/${SPEED},${POWER})+1.84`, how: 'fade', show: FIRE + (3.1 / SPEED) ** POWER + 1.2 }] }
export const strikes = (reach) => FIRE + (reach / SPEED) ** POWER
const HIT = `(T-${FIRE}-pow(R/${SPEED}, ${POWER}))`
export const lamp = { x: `R*saturate((T-${FIRE})/pow(R/${SPEED}, ${POWER}))`,
  strength: `3.2*saturate(T*1.4-0.15)*saturate((${DOWN[0] + 1}-${HIT})*1.5) + 10*exp(-pow((T-${FIRE}-0.03)/0.12, 2)) + (H < 1.5 ? 11 : 0)*exp(-pow((${HIT}-0.72)/0.10, 2)) + (H < 0.5 ? 22 : 0)*exp(-pow((${HIT}-${DOWN[0] + 0.05})/0.16, 2)) + ((H < 1.5 ? 30 : 0) - (H < 0.5 ? 30 : 0))*exp(-pow((${HIT}-1.05)/0.16, 2))`,
  color: [1, 0.10, 0.07] }
export const origin = [HOME, Y, 0]
export const flashes = [{ at: [HOME, Y, 0.12], time: FIRE + 0.03, width: 0.12, strength: 14 }]

function tubes(rows, sides) {
  const m = mesh()
  for (let k = 0; k < STRANDS; k++) {
    const first = m.position.length / 3
    for (let i = 0; i <= rows; i++) for (let j = 0; j <= sides; j++) put(m, [i / rows, j / sides, 0], [k])
    for (let i = 0; i < rows; i++) for (let j = 0; j < sides; j++) { const n = first + i * (sides + 1) + j; m.index.push(n, n + sides + 1, n + sides + 2, n, n + sides + 2, n + 1) }
  }
  return m
}
function ribbons(rows, n) {
  const m = mesh()
  for (let k = 0; k < n; k++) {
    const first = m.position.length / 3
    for (let i = 0; i <= rows; i++) for (const y of [-1, 1]) put(m, [i / rows, y, 0], [k])
    for (let i = 0; i < rows; i++) { const f = first + 2 * i; m.index.push(f, f + 2, f + 3, f, f + 3, f + 1) }
  }
  return m
}
function shed() {
  const r = random(53), list = [], spark = (born, at, velocity, size, life, heat, strength, gravity, drag) => list.push({ born, at, velocity, size: size * 0.8, life, heat, strength, gravity, drag })
  for (let i = 0; i < 170; i++) {            // dragged into the knot
    const a = r() * tau, R = 0.4 + 0.6 * r(), life = 0.35 + 0.35 * r(), d = [Math.cos(a), Math.sin(a), 1.2 * (r() - 0.5)]
    spark(0.1 + 0.95 * r(), [HOME + d[0] * R, Y + d[1] * R, d[2] * R], d.map((c, n) => (-c * R) / life + 0.8 * [-d[1], d[0], 0][n]), 0.004 + 0.005 * r(), life, 0.3 + 0.4 * r(), 1.6, 0, 0)
  }
  for (let i = 0; i < 160; i++) {            // torn off when it lets go
    const a = r() * tau, v = 0.4 + 3 * r() ** 2
    spark(FIRE + 0.08 * r(), [HOME, Y, 0], [v * (0.2 + r()), Math.sin(a) * v * 0.7, Math.cos(a) * v * 0.7], 0.005 + 0.007 * r(), 0.35 + 0.7 * r(), 0.1 + 0.6 * r(), 1.2 + 2 * r(), 0.5, 2.4)
  }
  for (let i = 0; i < 200; i++) {            // pressed out by the squeeze
    const a = r() * tau, v = 0.6 + 3.2 * r() ** 2, h = 1.3 * (r() - 0.5)
    spark(0.66 + 0.1 * r(), [0.13 + 0.2 * Math.cos(a), h - 0.28, 0.2 * Math.sin(a)], [Math.cos(a) * v, h * 0.8 + 0.6 * (r() - 0.3), Math.sin(a) * v], 0.005 + 0.007 * r() ** 2, 0.4 + 0.8 * r(), 0.1 + 0.5 * r(), 21 + 2.4 * r(), 0.9, 2.2)
  }
  const burst = (n, born, code, power) => {
    for (let i = 0; i < n; i++) {            // out of the ground
      const a = r() * tau, v = power * (0.4 + 3.4 * r() ** 2), up = 0.2 + 1.3 * r() ** 1.5, wall = code === 30
      const go = wall ? [-v * up, Math.sin(a) * v * 0.7, Math.cos(a) * v * 0.7] : [Math.cos(a) * v, v * up, Math.sin(a) * v]
      spark(born + 0.05 * r(), wall ? [-0.05, 0, 0] : [0.13 + 0.25 * Math.cos(a), -Y + 0.04, 0.25 * Math.sin(a)], go, 0.005 + 0.009 * r() ** 2, 0.5 + 1.1 * r(), 0.05 + 0.6 * r(), (code + 1.2 + 2.2 * r()) * 1, 1.6, 1.7)
    }
  }
  burst(420, DOWN[0], 20, 1), burst(300, 1.0, 30, 1)
  return sparks(list)
}
function stones() {
  const r = random(19), list = []
  for (let i = 0; i < 46; i++) {             // drawn off the floor around the knot
    const a = r() * tau, R = 0.35 + 0.5 * r()
    list.push({ at: [Math.cos(a) * R, Math.sin(a) * R, 0.7 * (r() - 0.5)], born: -1, velocity: [r(), r(), r()], life: 1, spin: [0, 0, 0].map(() => 5 * (r() - 0.5)), size: 0.008 + 0.016 * r() ** 2 })
  }
  for (let i = 0; i < 150; i++) {            // thrown up by the blow
    const a = r() * tau, R = 0.15 + 0.7 * r(), v = 0.5 + 1.5 * r()
    list.push({ at: [Math.cos(a) * R, Math.sin(a) * R, 0], born: 0.04 * r(), velocity: [Math.cos(a) * v, Math.sin(a) * v, 1.0 + 2.6 * r() ** 1.5], life: 1.2 + 0.9 * r(), spin: [0, 0, 0].map(() => 16 * (r() - 0.5)), size: (r() < 0.2 ? 0.055 : 0.02) * (0.6 + 0.8 * r()) })
  }
  return lumps(list, r)
}
function haze() {
  const r = random(5), m = mesh()
  for (let i = 0; i < 26; i++) {
    const a = (i / 26) * tau + r(), v = 0.7 + 1.2 * r(), own = [0.05 * r(), 20 * r(), Math.cos(a) * v, Math.sin(a) * v, 0.15 + 0.35 * r(), 1.1 + 0.8 * r(), 0.24 + 0.22 * r()], n = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, y]) => put(m, [Math.cos(a) * 0.3, Math.sin(a) * 0.3, 0.05], [x, y, ...own]))
    m.index.push(n[0], n[1], n[2], n[0], n[2], n[3])
  }
  return m
}

const LUMP = `vec3 rock(vec3 at, vec3 a, vec3 spin, float turn, float s){ vec3 axis = normalize(spin); return at + (a*cos(turn) + cross(axis,a)*sin(turn) + axis*dot(axis,a)*(1.-cos(turn)))*s; }\n`
export const layers = [
  // The cords: black and glossy like wet rope, split by veins of light.
  { name: 'Cords', blend: 'solid', mesh: tubes(72, 9), place: `
    float u = p.x, k = a.x, e = .006;
    vec3 c = cord(u,k), t = normalize(cord(min(u+e,1.),k) - cord(max(u-e,0.),k) + vec3(.00001,0.,0.)), s = normalize(cross(t, abs(t.y) > .92 ? vec3(1.,0.,0.) : vec3(0.,1.,0.))), n = cross(s,t);
    float at = p.y*TAU, r = girth(u,k)*(1. + .22*sin(at*3. + u*30.) + .10*sin(at*5. - u*47. + k));
    return c + (s*cos(at) + n*sin(at))*r;`, look: `
    float u = p.x, k = a.x, gone = fray(u,k), grain = fbm(vec2(u*34.+k*7.+20., p.y*5.+u*9.+10.)), left = grain - gone*1.05 - (1.-smoothstep(0.,.35,uTime-.25*u))*.9;
    if (left < 0. || uTime < .04) return vec4(0.,0.,0.,0.);
    vec3 n = normalize(cross(dFdx(world), dFdy(world)) + vec3(0.,0.,.000001)), eye = normalize(uEye - world);
    if (dot(n, eye) < 0.) n = -n;
    float twist1 = p.y*3. + u*4.8, groove = abs(sin(twist1*3.14159)), rim = pow(1.-abs(dot(n,eye)), 2.5), m = might();
    float vein = smoothstep(.88,.98, ridges(vec2(u*11.+k*5.-uTime*1.4, p.y*2.6+u*3.+k)))*(.55+.45*sin(u*20.-uTime*13.+k*2.)), seam = pow(1.-groove, 5.);
    float runs = pow(max(0., sin(u*7.-uTime*8.5+k*1.7)), 6.)*smoothstep(0.,.2,shot())*(1.-smoothstep(0.,.2,over()));
    vec3 c = vec3(.018,.007,.010)*(.4+.9*grain) + vec3(.20,.17,.19)*pow(max(0.,dot(n,normalize(eye+vec3(-.3,.9,.3)))), 26.)*(.4+.6*groove);
    c += blood(.50-.32*sat(m-.7))*(vein*3.4 + seam*(.35+2.2*runs))*m + vec3(.42,.004,.008)*rim*(.12+.35*m) + vec3(1.,.20,.12)*exp(-left*22.)*2.6*step(.001,gone + 1.-smoothstep(.2,.7,uTime));
    return vec4(c, 1.);` },

  // The light that hangs around them.
  { name: 'Glow', blend: 'add', mesh: ribbons(48, STRANDS), place: `
    float u = p.x, k = a.x; vec3 c = cord(u,k), t = normalize(cord(min(u+.012,1.),k) - cord(max(u-.012,0.),k) + vec3(.00001,0.,0.));
    return c + normalize(cross(uEye - c, t) + vec3(0.,.00001,0.))*p.y*(girth(u,k)*1.9 + .075 + .035*uPower);`, look: `
    float u = p.x, d = abs(p.y), m = might(), tear = fbm(vec2(u*8.+a.x*9.-uTime*1.6+30., p.y*1.6+uTime*.7+10.)), ends = smoothstep(0.,.08,u)*(1.-smoothstep(.9,1.,u));
    return vec4((vec3(1.,.010,.012)*exp(-d*d*5.)*(.05+.9*tear*tear)*.24)*m*ends*(1.-smoothstep(.75,1.,d))*(1.-fray(u,a.x)), 1.);` },

  // Loose threads that whip off when it bursts.
  { name: 'Threads', blend: 'add', mesh: ribbons(26, 90), place: `
    float o = slam() - .02*hash(vec2(a.x,4.)), u = p.x, k = a.x, at = k*2.399, life = .7+.9*hash(vec2(k,8.));
    if (o < 0. || o > life) return vec3(0.,-50.,0.);
    float r = .15+.55*hash(vec2(k,9.)), up = (.9+1.7*hash(vec2(k,11.)))*(.6+.75*uPower)*ease(o/.25), w = u*(1.+1.6*o);
    vec3 c = site() + flat1(vec2(cos(at),sin(at))*(r + .5*u*ease(o/.5))) + outward()*(up*u);
    c += (vec3(sin(u*9.+k+uTime*5.), 0., cos(u*8.+k*2.+uTime*4.)) + vec3(sin(u*23.+k*3.-uTime*7.), .5*sin(u*19.+k), cos(u*21.+k-uTime*6.))*.35)*.11*w;
    vec3 side = normalize(cross(uEye - c, outward() + vec3(.13*sin(k),0.,.1)));
    return c + side*p.y*.014*(1.-.7*u);`, look: `
    float o = slam(), life = .7+.9*hash(vec2(a.x,8.)), run = smoothstep(.35,.6, noise2(vec2(p.x*7.+a.x*5.-uTime*4.+40., a.x)));
    return vec4(blood(sat(.15+o*.8+p.x*.25))*exp(-p.y*p.y*5.)*(1.-smoothstep(life*.45,life,o))*run*2.4*(1.-.6*p.x), 1.);` },

  // The blow on the ground: a burning ring that runs out, and the scorched cracks it leaves.
  { name: 'Shock', blend: 'over', mesh: card(-3, -3, 3, 3), place: `if (slam() < 0.) return vec3(0.,-50.,0.); return site() + outward()*.012 + flat1(p.xy);`, look: `
    float t = slam(), r = length(p.xy), at = atan(p.y,p.x), rag = fbm(vec2(cos(at)*2.6+20., sin(at)*2.6+20.)), strong = mix(.98,1.30,uPower)*(hard() ? .72 : 1.);
    float R = ease(t/.55)*1.75*strong*(.86+.32*rag), w = .05+.10*t, tongue = fbm(vec2(at*5.+40., r*3.-t*4.+20.));
    float ring = bell((r-R)/w)*(.35+1.3*tongue) + .55*exp(-max(0.,R-r)*5.)*step(r,R)*smoothstep(.42,.72,tongue);
    float web = 0., far = .95*strong*(.7+.6*rag);
    for (int i=0; i<9; i++) { float go = float(i)*.698 + .5*hash(vec2(float(i),6.)) + .16*(noise2(vec2(r*7.+float(i)*4., 3.))-.5), off = abs(sin((at-go)*.5))*2.*r; if (cos(at-go) > 0.) web = max(web, (1.-smoothstep(.004,.013*(1.-r/far)+.005,off))*step(r,far)); }
    web *= smoothstep(r*.35, r*.35+.03, t);
    float gone = 1.-smoothstep(1.7,2.7,t), cool1 = sat(t*.9), soot = .50*exp(-r*r/(.28*strong))*smoothstep(0.,.06,t);
    vec3 fire = blood(.12+cool1*.6)*ring*exp(-t*3.2)*3.4 + blood(.25+cool1*.6)*web*exp(-t*1.4)*3.2 + vec3(1.,.05,.04)*exp(-r*r/.35)*exp(-t*5.)*1.6;
    return vec4(fire*(1.-smoothstep(2.5,2.95,r)), sat(web*.9 + soot)*gone);` },

  { name: 'Stones', blend: 'solid', mesh: stones(), extra: LUMP, place: `
    if (a.w < 0.) {
      float on = smoothstep(.15+.5*b.x, .5+.5*b.x, uTime)*(1.-smoothstep(0.,.25,shot())), spin = uTime*(1.2+b.y) + b.z*6., near = 1.-.45*smoothstep(.3,1.3,uTime);
      if (on <= 0.) return vec3(0.,-50.,0.);
      vec2 q = vec2(cos(spin)*p.x - sin(spin)*p.y, sin(spin)*p.x + cos(spin)*p.y)*near;
      return rock(hand() + vec3(q.x + max(shot(),0.)*2., q.y, p.z), a.xyz, cc.xyz, uTime*2., cc.w*on); }
    float t = slam() - a.w;
    if (t < 0. || t > b.w) return vec3(0.,-50.,0.);
    vec3 at = site() + flat1(p.xy) + (flat1(b.xy)*(1.-.18*t) + outward()*b.z*(hard() ? .8 : 1.))*t + uDown*(2.3*t*t);
    at -= uDown*max(0., .012 - above(at));
    return rock(at, a.xyz, cc.xyz, length(cc.xyz)*min(t,.9), cc.w*(1.+.4*uPower)*(1.-smoothstep(b.w-.35,b.w,t)));`, look: `
    vec3 n = normalize(cross(dFdx(world), dFdy(world)) + vec3(0.,0.,.000001));
    if (dot(n, uEye - world) < 0.) n = -n;
    vec3 to = (a.w < 0. ? hand() : site() + outward()*.25) - world;
    float key = .25+.75*max(0.,dot(n,normalize(vec3(-.3,0.,.5) - uDown*.8))), warm = max(0.,dot(n,normalize(to)))/(1.+7.*dot(to,to)), rough = fbm(world.xy*30. + world.z*22. + 90.);
    return vec4(vec3(.105,.10,.098)*key*(.35+1.1*rough) + vec3(1.,.07,.05)*warm*(a.w < 0. ? might()*.7 : 1.6*exp(-max(slam(),0.)*3.))*(.5+rough), 1.);` },

  { name: 'Dust', blend: 'over', mesh: haze(), place: `
    float t = slam() - a.z;
    if (t < 0. || t > b.w) return vec3(0.,-50.,0.);
    return facing(site() + flat1(p.xy + b.xy*(1.-exp(-t*2.4))*.8) + outward()*(.06 + b.z*(1.-exp(-t*2.))), a.xy*cc.x*(.5+1.5*ease(t/b.w)));`, look: `
    float t = slam() - a.z, age = t/b.w;
    if (t < 0. || age > 1.) return vec4(0.,0.,0.,0.);
    float d = length(a.xy); if (d > .98) return vec4(0.,0.,0.,0.);
    float n = fbm(a.xy*1.7+a.w+vec2(0.,-t*.25)+20.), puff = smoothstep(.36,.80, n + .42*(1.-d))*(1.-smoothstep(.55,.98,d)), alpha = .34*puff*smoothstep(0.,.05,t)*pow(1.-age,1.6);
    return vec4((vec3(.070,.062,.062)*(.7+.6*n) + vec3(1.,.06,.05)*.55*pulse(slam()-.03,.22))*alpha, alpha);` },

  // White heat where it matters: the heart of the knot, the squeeze, the blow.
  { name: 'Flash', blend: 'add', glare: true, mesh: card(-1, -1, 1, 1), place: `
    float on = step(.25,hit()), s = step(-.02,slam());
    vec3 at = mix(mix(hand()+vec3(.05,0.,.05), heart(), on), site()+outward()*.12, s);
    return facing(at, p.xy*mix(mix(.55,.85,on),1.35,s));`, look: `
    float on = step(.25,hit()), s = step(-.02,slam()), gather = smoothstep(.5,1.3,uTime)*(1.-smoothstep(0.,.10,shot()));
    float k = mix(mix(2.6*pulse(shot()-.02,.11) + .30*gather, 2.4*squeeze(), on), 3.4*exp(-max(slam(),0.)*13.), s);
    return vec4(star(p.xy, .35, mix(1.1,.6,s), vec3(1.,.05,.04))*k*.75 + streak(p.xy, vec3(1.,.07,.06))*k*.8, 1.);` },

  { name: 'Sparks', blend: 'add', mesh: shed(), extra: `vec4 last(vec4 a, vec4 cc){ return vec4(a.xy, a.z + (uPower > .5 && uHit < .5 && a.z > 1.9 && abs(cc.w) > 20. ? ${(DOWN[1] - DOWN[0]).toFixed(2)} : 0.), a.w); }\n`, place: `return sparkPlace(p, last(a,cc), b, cc, 4.6);`, look: `vec3 c = sparkLight(last(a,cc), b, cc); return vec4(c.x, c.y*.22, c.z*.30, 1.);` },

  // The air: wrung round the knot, wrung round the body and torn open by the squeeze, thrown wide by the blow.
  { name: 'Air', blend: 'air', bend: .05, mesh: card(-1, -1, 1, 1, 2), place: `
    float on = step(.05,hit()), s = step(0.,slam());
    return facing(mix(mix(hand(), heart(), on), site()+outward()*.3, s), p.xy*3.2);`, look: `
    vec2 q = p.xy*3.2, o = vec2(0.,0.); float on = step(.05,hit()), s = step(0.,slam()), r = length(q)+.0001, more = 1.+.4*uPower;
    float pull = smoothstep(.2,1.2,uTime)*(1.-smoothstep(0.,.2,shot())), hold = smoothstep(.05,.5,hit())*(1.-smoothstep(0.,.1,over()));
    if (s > .5) { float t = slam(); o += airWave(q, 3.0*ease(t/.9), .24+.25*t, .42*exp(-t*2.0)*more) + airWave(q, 2.3*ease(max(t-.10,0.)/.9), .16+.2*t, .20*exp(-t*2.2)*more); }
    else if (on > .5) {
      float grip = hold*(.5+1.1*squeeze())*more; o += airPull(q, .75, -.16, .24)*grip + airBoil(q*1.6, uTime*3., .09)*grip*exp(-r*r*.5);
      for (int i=0; i<5; i++) { float k = float(i), a = k*1.2566 + .6*hash(vec2(k,4.)), c = cos(a), n = sin(a); vec2 v = vec2(c*q.x+n*q.y - .45, c*q.y-n*q.x); o += vec2(n,-c)*airLips(airTear(v, 1.2+.8*hash(vec2(k,6.)), .07*sat(grip*1.4), k+1.), .20)*2.; } }
    else o += airPull(q, .42, -.10, .17)*pull*more;
    return vec4(o*(1.-smoothstep(.72,.98,length(p.xy))), 0., 1.);` },
]
