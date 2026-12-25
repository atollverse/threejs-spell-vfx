// Kingsblade: one giant sword, as long as three men. Two rings of light spin and shrink onto its guard while stones lift off the floor;
// everything dims for a moment, then it bursts forward behind a cone of bent air, runs its target through, holds, and goes off in light.
// Built on sunblade.mjs: the same sword, flight and marks, on its own clock and much larger. It is the strongest form already, so it has no empowered one.
import { random, mesh, put, card, sparks, lumps } from './shared.mjs'
import { flight, sword, rubble, haze, bow, layers as small } from './sunblade.mjs'

export const set = 'mage', line = 'blade'
export const PLAY = 2.8, SECONDS = 7, has = { charge: true, power: false, hits: ['person', 'wall', 'ground'] }
export const size = 3.8
export const range = { min: 5, max: 25, endless: false }
const FIRE = 2.0, HOME = -1.34, Y = 1.25, LENGTH = 1.09, BITE = 0.27, SPEED = 7.5, POWER = 1.7, COAST = 5, BLOW = 0.55, tau = Math.PI * 2   // BLOW: seconds from the strike to the blast
const LAST = SPEED * POWER * ((range.max / size - LENGTH + BITE) / SPEED) ** (1 - 1 / POWER), AIM = 0.16
export const scenes = { person: { reach: 9, view: 'giant', stand: [{ kind: 'dummy', x: HOME + 9 }, { kind: 'wall', x: HOME + 11.5 }] }, wall: { reach: 10, view: 'giant', stand: [{ kind: 'wall', x: HOME + 10 }] },
  ground: { reach: Y / Math.sin(AIM), aim: -AIM, view: 'giant', stand: [{ kind: 'wall', x: HOME + 11.5 }] },
  far: { reach: 18, struck: 'person', view: 'giant', stand: [{ kind: 'dummy', x: HOME + 18 }, { kind: 'wall', x: HOME + 20.5 }] },
  miss: { reach: range.max, struck: 'none', view: 'giant', stand: [] } }

const HURTS = [1, 1]   // how hard it throws a body back, plain and empowered
export const common = flight({ FIRE, HOME, Y, LENGTH, BITE, SPEED, POWER, COAST, LAST, size, hurts: HURTS, pull: [1.2, 1.9] }) + `
#define BROAD 1.35
#define BLOW ${BLOW.toFixed(2)}
float blast(){ return missed() ? -9. : hit() - BLOW; }
float way(){ return smoothstep(.1, 1.4, guard()-HOME); }
float dim(){ return 1. - .82*smoothstep(FIRE-.34, FIRE-.12, uTime)*(1.-smoothstep(-.03,.02,shot())); }
float heat(){ return smoothstep(.15,.9,uTime)*dim()*(.70 + .55*smoothstep(.9,1.6,uTime) + 1.3*pulse(shot()-.03,.15) + 1.6*pulse(struck()-.03,.14) + 2.2*smoothstep(-.28,0.,blast()) + .3*way())*(1. - .45*smoothstep(.10,.30,hit())*(1.-smoothstep(-.28,-.05,blast()))); }
float burn(){ return missed() ? smoothstep(.10,1.10,hit()) : smoothstep(-.03,.22,blast()); }
float wipe(){ return 1.25*smoothstep(.15,1.15,uTime); }
float rush(){ return smoothstep(0.,.16,shot())*(1.-smoothstep(0.,.14,hit())); }
vec3 lane(float k){ return vec3(0.,0.,0.); }
vec3 seat(){
  float shiver = .005*smoothstep(1.0,1.8,uTime)*(1.-smoothstep(0.,.04,shot())) + .006*smoothstep(-.3,0.,blast())*(1.-burn());
  return vec3(guard() + shiver*sin(uTime*91.), YY + .010*sin(uTime*2.1)*(1.-smoothstep(1.4,1.9,uTime)) + shiver*sin(uTime*117.), 0.);
}
// A line that breaks at whole numbers, and how far a point is from it.
float jag(float x, float s){ float i = floor(x); return mix(hash(vec2(i+90.,s)), hash(vec2(i+91.,s)), x-i) - .5; }
float bolt(vec2 p, float often, float high, float s){
  float x = p.x*often + s*7.3, y = high*jag(x, s) + high*.30*jag(x*3.1, s+5.) + high*.12*jag(x*8.7, s+9.), slope = high*often*(hash(vec2(floor(x)+91.,s)) - hash(vec2(floor(x)+90.,s)));
  return abs(p.y - y)/sqrt(1. + slope*slope);
}
`
export const light = `
vec4 lightAt(){ return missed() || blast() < -.1 ? vec4(guard()+.55, YY, .12, 7.*heat()*(1.-burn()) + 22.*pulse(shot()-.045,.11) + 34.*pulse(struck()-.03,.14)) : vec4(FACE-.25, YY, .12, 7.*heat()*(1.-burn()) + 46.*pulse(max(blast()-.03,0.),.24)); }
`
export const reacts = {
  person: { does: ['stuck', 'push'], react: 'knockdown', strength: 1, push: [1, 0.35] },
  wall: { react: 'break', strength: 1, push: [1, 0] },
  ground: { react: 'break', strength: 1, push: [1, 0] },
}
export const face = [[0, 'cold', .8], [1.1, 'strain', .7], [1.85, 'strain', 1], [2.05, 'roar', 1], [2.7, 'roar', .7], [3.6, 'cold', 1], [6.4, 'calm', 1]]      // the caster's face: second, mood, how strong
export const interrupt = { can: false, why: 'finisher' }      // the last blow: nothing stops it once it has begun
export const strikes = (reach) => FIRE + (Math.max(reach / size - LENGTH + BITE, 0) / SPEED) ** (1 / POWER)
const HIT = `(T-${FIRE}-pow((R-${(LENGTH - BITE).toFixed(2)})/${SPEED}, ${(1 / POWER).toFixed(4)}))`
export const lamp = { x: `min(${SPEED}*pow(max(T-${FIRE},0), ${POWER}), R-${(LENGTH - BITE).toFixed(2)}) + 0.55`,
  strength: `7*saturate(T*1.3-0.2)*saturate((${BLOW + 0.2}-${HIT})*6) + 22*exp(-pow((T-${FIRE}-0.045)/0.11, 2)) + (H < 1.5 ? 34 : 0)*exp(-pow((${HIT}-0.03)/0.14, 2)) + (H < 1.5 ? 46 : 0)*exp(-pow((${HIT}-${BLOW + 0.05})/0.20, 2))`, color: [1, 0.66, 0.32] }
export const origin = [HOME, Y, 0]
export const flashes = [{ at: [HOME, Y, 0.12], time: FIRE + 0.045, width: 0.11, strength: 22 }, { strike: true, at: [-0.1, 0, 0.12], time: 0.03, width: 0.14, strength: 34 }]

function shed() {
  const r = random(31), list = []
  const spark = (born, at, velocity, size, life, heat, strength, gravity, drag) => list.push({ born, at, velocity, size: size * 0.55, life, heat, strength, gravity, drag })
  const kind = () => [[0, 3.6], [0.3, 2.8], [0.35, 2.6], [0.7, 1.8]][Math.floor(r() * 4)]
  for (let i = 0; i < 150; i++) {            // drawn in to the guard
    const a = r() * tau, R = 0.35 + 0.65 * r(), life = 0.4 + 0.35 * r(), d = [0.9 * (r() - 0.4), Math.sin(a) * 0.55, Math.cos(a)]
    spark(0.5 + 1.0 * r() ** 0.8, [HOME + d[0] * R, Y + d[1] * R, d[2] * R], d.map((c) => (-c * R) / life), 0.004 + 0.004 * r(), life * 1.02, 0.25, 2.4, 0, 0)
  }
  for (let i = 0; i < 190; i++) {            // the burst at the guard, mostly back and out
    const a = r() * tau, long = i < 50, v = long ? 1.8 + 2.4 * r() : 0.3 + 1.5 * r() ** 2, [h, s] = kind()
    spark(FIRE + 0.05 * r(), [HOME, Y, 0], [(-1.1 + 1.5 * r()) * v, Math.sin(a) * v * 0.8, Math.cos(a) * v * 0.8], (long ? 0.011 : 0.007) * (0.6 + 0.8 * r()), (long ? 0.45 : 0.9) * (0.6 + 0.9 * r()), h, s * (0.6 + r()), 0.6, 2.2)
  }
  for (let i = 0; i < 720; i++) {            // shed along the path
    const x = 0.02 + 6.6 * r() ** 1.5, a = r() * tau, v = 0.08 + 0.55 * r() ** 2, [h, s] = kind()
    spark(FIRE + (x / SPEED) ** (1 / POWER) + 0.03, [HOME + x - 0.2 + 0.9 * r() ** 3, Y + 0.03 * (r() - 0.5), 0.03 * (r() - 0.5)], [0.2 + 1.2 * r() ** 2, Math.sin(a) * v + 0.08, Math.cos(a) * v], 0.004 + 0.007 * r() ** 2, 0.6 + 1.7 * r(), h, 40 + s * (0.6 + r()), 0.28 + 0.2 * r(), 1.5)
  }
  const fly = (n, longs, born, spread, fast, code) => {
    for (let i = 0; i < n; i++) {
      const a = r() * tau, long = i < longs, v = fast * (long ? 0.9 + 1.1 * r() : 0.15 + 0.9 * r() ** 2), out = 0.35 + 0.8 * r(), [h, s] = kind(), R = spread * r()
      spark(born + 0.05 * r(), [-0.01, Math.sin(a) * R, Math.cos(a) * R], [-v * (0.2 + 0.8 * r()), Math.sin(a) * v * out, Math.cos(a) * v * out], (long ? 0.012 : 0.007) * (0.6 + 0.8 * r()), (long ? 0.45 : 1.0) * (0.6 + 0.9 * r()), h, code + s * (0.7 + r()), 0.8, 2.0)
    }
  }
  fly(320, 90, 0, 0.03, 2.4, 50)
  fly(520, 170, BLOW, 0.12, 3.2, 50)
  for (let i = 0; i < 70; i++) {             // lances of light, at the strike and at the blast
    const a = r() * tau, v = 2 + 8 * r() ** 2, out = 0.5 + 0.6 * r()
    spark(i < 26 ? 0.012 * r() : BLOW + 0.03 * r(), [-0.02, 0, 0], [-v * (0.1 + 0.7 * r() ** 2), Math.sin(a) * v * out, Math.cos(a) * v * out], 0.008 + 0.016 * r() ** 2, 0.18 + 0.24 * r(), 0.1, 54 + 2 * r(), 0, 3.4)
  }
  for (let i = 0; i < 420; i++) {            // the blade itself goes off: thrown out along its whole length, then embers
    const s = r(), a = r() * tau, v = i < 200 ? 0.5 + 1.6 * r() ** 2 : 0.05 + 0.25 * r()
    spark(BLOW - 0.02 + 0.08 * r(), [-1.2 + 1.2 * s, 0.03 * Math.sin(a), 0.03 * Math.cos(a)], [0.3 * (r() - 0.7), Math.sin(a) * v + 0.1, Math.cos(a) * v], 0.004 + 0.007 * r() ** 2, 0.6 + 1.4 * r(), 0.1 + 0.4 * r(), 52 + 1.6 * r(), i < 200 ? 0.35 : -0.05, 1.8)
  }
  return sparks(list)
}

// Stones off the floor. birth -1: they hang in the air while it gathers and are swept away by the shot; else thrown up as the sword goes over them.
function stones() {
  const r = random(77), list = []
  for (let i = 0; i < 260; i++) {
    const early = i < 90, big = r() < 0.2, side = (r() < 0.5 ? -1 : 1) * (0.03 + 0.42 * r() ** 1.4)
    list.push({ at: [HOME + (early ? -0.35 + 1.6 * r() : 6.4 * r() ** 1.3), 0, side], born: early ? -1 : 0.05 * r(), velocity: [0.2 + 0.5 * r(), 0.35 + 0.65 * r() ** 1.5, side * (0.6 + 1.2 * r())], life: 1.1 + 0.8 * r(),
      spin: [0, 0, 0].map(() => 14 * (r() - 0.5)), size: (big ? 0.021 : 0.009) * (0.6 + 0.9 * r()) })
  }
  return lumps(list, r)
}
function rings() {
  const m = mesh()
  for (let k = 0; k < 2; k++) { const n = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, y]) => put(m, [x, y, 0], [k])); m.index.push(n[0], n[1], n[2], n[0], n[2], n[3]) }
  return m
}

const from = (name, change = {}, swap = []) => {
  const l = { ...small.find((x) => x.name === name), ...change }
  for (const [key, a, b] of swap) { if (!l[key].includes(a)) throw new Error(`${name}: ${a}`); l[key] = l[key].replace(a, b) }
  return l
}
export const layers = [
  from('Sword', { mesh: sword() }),

  // White heat round the blade, and fine lightning that jumps along it.
  { name: 'Aura', blend: 'add', mesh: card(-1.5, -0.37, 1.35, 0.37, 10), place: `if (burn() >= 1.) return vec3(0.,-50.,0.); return ride(along(vec3(seat().x, seat().y, 0.), p.xy), 1.);`, look: `
    float x = p.x, d = abs(p.y), k = rush(), h = heat();
    float along1 = smoothstep(-.40-1.0*k,-.10,x)*(1.-smoothstep(1.10,1.30,x)), lit = smoothstep(x-.12, x+.02, wipe())*(1.-burn());
    if (d > .36 || along1*lit < .002) return vec4(0.,0.,0.,1.);
    if (through(ride(world, -1.))) return vec4(0.,0.,0.,1.);
    float tear = fbm(vec2(x*4.+uTime*(3.+8.*k)+20., p.y*10.+uTime*.6+9.));
    float ends = max(max(.10-x, x-.94), 0.), d2 = d*d + ends*ends;
    vec3 c = vec3(1.,.50,.14)*(exp(-d2/.0045)*(.5+.7*tear)*1.0 + exp(-d2/.011)*.55);
    float beat = floor(uTime*13.), jump = smoothstep(.9,1.8,uTime)*(.35+.65*step(0.,shot()));
    for (int i=0; i<4; i++) {
      float s = float(i)*3. + beat*1.7 - 40.*floor(beat*1.7/40.), show = jump < .001 || hash(vec2(s,8.)) < .45 ? 0. : smoothstep(.40,.55, noise2(vec2(x*3.+s*5.+30., s)));
      if (show <= 0.) continue;
      c += vec3(1.,.80,.50)*bell(bolt(vec2(x,p.y), 4.5, .17, s)/.0030)*show*jump*2.6*exp(-d*4.);
    }
    return vec4(c*h*along1*lit*(1.-smoothstep(.24,.36,d)), 1.);` },

  // Two rings that spin, tilt and shrink onto the guard, with curved lines pulled in after them.
  { name: 'Rings', blend: 'add', mesh: rings(), place: `
    if (uTime > FIRE-.04) return vec3(0.,-50.,0.);
    float w = a.x*2.4 + uTime*(1.1+a.x*.5), lean = .30*(1.-smoothstep(1.0,1.8,uTime)*.6);
    return vec3(seat().x + lean*(p.x*cos(w)+p.y*sin(w)), seat().y + p.y, p.x);`, look: `
    float k = smoothstep(.55,FIRE-.12,uTime), r = length(p.xy), at = atan(p.y,p.x), R = mix(.40-.05*a.x, .055, k*k), on = smoothstep(.10,.45,uTime)*(1.-smoothstep(FIRE-.14,FIRE-.04,uTime));
    if (on < .002) return vec4(0.,0.,0.,1.);
    float run = .45 + .55*sin(at*(2.+a.x) - uTime*(6.+9.*k)), ring = bell((r-R)/.0040)*(.25+2.0*run*run) + bell((r-R)/.030)*.10;
    vec3 c = cooling(.22)*ring;
    for (int i=0; i<3; i++) {
      float n = float(i) + a.x*3., go = at - n*2.094 - 2.3*log(r+.02) - uTime*1.2, off = abs(sin(go*.5))*2.*r*.40;
      float f = r*1.3 + uTime*1.5 + hash(vec2(n+1.,5.)); f -= floor(f);
      c += vec3(1.,.74,.38)*bell(off/(.0006+.0050*smoothstep(0.,.25,f)*(1.-smoothstep(.25,.5,f))))*smoothstep(.0,.25,f)*(1.-smoothstep(.25,.5,f))*2.6*smoothstep(.45,.9,uTime)*(1.-smoothstep(.6,.95,r))*smoothstep(R*.6,R,r);
    }
    return vec4(c*on*(1.+1.2*k), 1.);` },

  // What is left where it went: a hot core that frays into branching threads, breaks up and goes out.
  { name: 'Wake', blend: 'add', mesh: card(HOME - 0.1, -0.6, HOME + 7.2, 0.6, 60), place: `if (shot() < 0.) return vec3(0.,-50.,0.); return along(vec3(0.,YY,0.), vec2(min(p.x, guard()+.1), p.y));`, look: `
    float x = p.x, y = p.y, age = passed(x + .30);
    if (age < 0. || x < HOME-.05 || x > HOME+STOP-.30+drift(9.).x) return vec4(0.,0.,0.,1.);
    float fresh = exp(-age*3.4), root = smoothstep(HOME-.10,HOME+.75,x), spread = (.10 + .36*(1.-exp(-age*3.)))*(.06+.94*root);
    if (age > 2.4 || abs(y) > .58 || abs(y) > max(.97*spread + .07, 2.4*(.07+.16*(1.-exp(-age*2.2)))*(.15+.85*root)) + .12*age*fresh) return vec4(0.,0.,0.,1.);
    float gas = fbm(vec2(x*2.2-age*.5+40., y*4.+age*.3+20.)), veil = bell(y/((.07+.16*(1.-exp(-age*2.2)))*(.15+.85*root)))*smoothstep(.40,.75,gas+.25*fresh)*exp(-age*1.9);
    vec3 c = vec3(1.,.60,.24)*(bell(y/(.05+.05*age))*fresh*2.0) + mix(vec3(1.,.42,.10), vec3(1.,.72,.40), gas)*veil*1.5 + cooling(sat(age*.6))*bell(bolt(vec2(x,y), 2.2, spread*.22, 2.)/(.0036+.012*fresh))*(2.4+9.*fresh)*(1.-smoothstep(.45,1.15,age));
    for (int i=0; i<7; i++) {
      float s = float(i)*2. + 11., born = .025*float(i);
      if (age < born) continue;
      float live = noise2(vec2(x*2.3+s*6., s)), gone = smoothstep(.25+.8*live, .45+1.0*live, age);
      if (live < .38 || gone >= 1.) continue;
      float d = bolt(vec2(x,y), 1.9+.35*float(i), spread*(.40+.15*float(i)), s);
      c += cooling(sat(age*.5+.04*float(i)))*(bell(d/(.0036+.004*fresh)) + .16*bell(d/.022))*smoothstep(.38,.50,live)*(1.-gone)*(1.5+7.*fresh);
    }
    return vec4(c*smoothstep(HOME-.05,HOME+.20,x)*smoothstep(0.,.05,age)*mix(1., 1.-smoothstep(-.70,-.02, x-min(guard()+.1, HOME+STOP-.30+drift(9.).x)), step(0.,struck()))*(1.-smoothstep(.46,.58,abs(y))), 1.);` },

  from('Bow', { mesh: bow(1) }),

  { name: 'Stones', blend: 'solid', mesh: stones(), place: `
    bool early = a.w < 0.;
    float t = early ? shot() : passed(p.x-.55) - a.w, up = early ? smoothstep(.45+.5*hash(b.xy*9.), 1.9, uTime) : step(0.,t), size = cc.w*(early ? smoothstep(.0,.3,up) : smoothstep(0.,.05,t))*(1.-smoothstep(b.w-.35,b.w,t));
    if (size <= 0. || (!missed() && p.x > FACE) || (!early && p.x-.55 > HOME+STOP)) return vec3(0.,-50.,0.);
    vec3 at = vec3(p.x, YY, p.z), axis = normalize(cc.xyz);
    at += uDown*above(at);
    float go = max(t,0.), turn = length(cc.xyz)*(early ? up*.25 + min(go,.6) : min(go,.7));
    at += vec3(b.x, 0., b.z)*go*(1.-.2*go) - uDown*(b.y*go*(early ? .5 : 1.) + (early ? b.y*.30*up : 0.)) + uDown*(.95*go*go);
    at -= uDown*max(0., .004 - above(at));
    return at + (a.xyz*cos(turn) + cross(axis,a.xyz)*sin(turn) + axis*dot(axis,a.xyz)*(1.-cos(turn)))*size;`, look: `
    vec3 n = normalize(cross(dFdx(world), dFdy(world)) + vec3(0.,0.,.000001));
    if (dot(n, uEye - world) < 0.) n = -n;
    vec3 to = vec3(clamp(world.x, guard()-.1, guard()+1.), YY, 0.) - world;
    float key = .25+.75*max(0.,dot(n,normalize(vec3(-.3,0.,.5) - uDown*.8))), warm = max(0.,dot(n,normalize(to)))/(1.+14.*dot(to,to)), rough = fbm(world.xy*40. + world.z*30. + 90.);
    return vec4(vec3(.105,.10,.095)*key*(.35+1.1*rough) + vec3(1.,.60,.26)*warm*heat()*(1.-burn())*.55*(.5+rough), 1.);` },

  from('Crack', {}, [['look', '(.86+.28*uPower)', '(.44+.34*ease(blast()/.10))'], ['look', 'exp(-t*1.5)', '(.8*exp(-t*2.6)+1.1*exp(-max(blast(),0.)*3.2)*step(0.,blast()))'], ['look', '1.-smoothstep(.085,.11, r', '1.-smoothstep(.030,.050, r'], ['look', 'w = .020*', 'w = .011*']]),
  from('Rubble', { mesh: rubble() }, [['place', 'hit() - a.w', 'hit() - a.w - step(.45, hash(b.xy*3.))*BLOW'], ['look', 'hit() - a.w', 'hit() - a.w - step(.45, hash(b.xy*3.))*BLOW'], ['place', 'cc.w*(1.+.35*uPower)', 'cc.w*.75']]),
  from('Dust', { mesh: haze() }, [['place', 'hit() - a.z', 'hit() - a.z - BLOW*.9'], ['look', 'hit() - a.z', 'hit() - a.z - BLOW*.9'], ['look', '.60*puff', '.42*puff'], ['look', 'pulse(hit()-.03,.20)', '(1.6*pulse(blast()-.05,.25))']]),

  // Rings of force: at the hand, at the strike, and a last wide one at the blast.
  { name: 'Ring', blend: 'add', mesh: card(-1.9, -1.9, 1.9, 1.9), place: `if (shot() < 0. || blast() > .9 || (struck() < 0. && shot() > .7)) return vec3(0.,-50.,0.); if (struck() >= 0.) return strikeAt().xyz + onSurface(vec3(-.03, p.y, p.x)); return vec3(HOME+.02+.35*p.x, YY+p.y, .92*p.x);`, look: `
    float s = step(0.,struck()), b2 = step(0.,blast()), dt = mix(mix(shot(), struck(), s), blast(), b2), r = length(p.xy), at = atan(p.y,p.x), R = ease(dt/mix(.34,.5,b2))*mix(mix(.62,.70,s),1.55,b2);
    if (r > R + .04 + .10*max(dt,0.)) return vec4(0.,0.,0.,1.);
    float broken = smoothstep(.40,.64, fbm(vec2(at*2.1+20., max(dt,0.)*1.5)) + .25*exp(-dt*12.)), w = .008+.030*max(dt,0.);
    float k = bell((r-R)/w) + .20*exp(-max(0.,R-r)*9.)*step(r,R);
    return vec4(cooling(sat(dt*1.6))*k*broken*mix(2.6,3.4,b2)*exp(-dt*mix(9.,8.,b2))*step(0.,dt), 1.);` },

  { name: 'Flash', blend: 'add', glare: true, mesh: card(-1, -1, 1, 1), place: `
    if (uTime < .9 || blast() > .75 || (shot() > .45 && struck() < -.06) || (struck() > .28 && blast() < -.12)) return vec3(0.,-50.,0.);
    float on = step(-.06,struck()), b2 = step(-.12,blast());
    vec3 at = mix(vec3(HOME+.02+.4*(guard()-HOME)*step(FIRE,uTime), YY, .03), vec3(FACE-.05-.12*b2, YY, .03), on);
    return facing(at, p.xy*mix(mix(.62,.80,on), 1.35, b2));`, look: `
    float gather = smoothstep(.9,1.75,uTime)*dim()*(1.-smoothstep(0.,.03,shot())), on = step(-.06,struck()), b2 = step(-.12,blast());
    float k = mix(mix(4.2*pulse(shot()-.045,.11), 2.6*pulse(struck()-.03,.07), on), 4.2*pulse(min(blast()-.02,0.),.05)*pulse(max(blast()-.02,0.),.16), b2);
    return vec4(star(p.xy, .21, mix(1.35,.8,on), vec3(1.,.64,.26))*(k + .34*gather) + streak(p.xy, vec3(1.,.64,.26))*(k*1.1 + .5*gather), 1.);` },

  { name: 'Sparks', blend: 'add', mesh: shed(), place: `return sparkPlace(p, a, b, cc, 6.5);`, look: `return vec4(sparkLight(a, b, cc), 1.);` },

  from('Air', { mesh: card(HOME - 1.1, -1.2, HOME + 7.6, 1.2, 60) }, [['extra', 'return h;', `if (blast() > 0.) h += 2.6*packet(length(p-vec2(FACE,0.)) - 1.5*ease(blast()/.7) - .03, .09+.05*blast())*exp(-blast()*2.6)*smoothstep(0.,.04,blast());
      return h;`]])
]
