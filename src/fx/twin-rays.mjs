// Twin Rays: a stream of braided light from both palms. Met by another stream it is held in mid-air: the point where they meet sways, is driven back, then the caster leans in and it breaks through.
// Nobody answering, it simply burns what it meets. Empowered: thicker, wilder, and it throws further.
// How the two streams meet (body, winding strands, a contact point that sways, a burst across it) follows blk-beam-clash and blk-beam-tube of Eteru-ThreeJS-VFX by SunneV
// (https://github.com/SunneV/Eteru-ThreeJS-VFX, Apache License 2.0, see THIRD_PARTY.md here); changed: every formula is written anew for these layers.
// Metres, y up, it flies along +x. See shared.mjs for what the formulas may use.
import { random, mesh, put, card, sparks } from './shared.mjs'
import { layers as small, rubble, haze } from './sunblade.mjs'

export const set = 'mage', line = 'duel'
export const PLAY = 3.7, SECONDS = 8.5, has = { charge: true, power: true, hits: ['person', 'wall', 'ground'] }
export const range = { min: 3, max: 14, endless: false }
const FIRE = 1.3, PUSH = 4.7, WON = 5.4, STOP = 4.3, SPEED = 17, HOME = -1.34, Y = 1.25, AIM = 0.36, tau = Math.PI * 2
export const scenes = { person: { reach: 4.1, stand: [{ kind: 'dummy', x: HOME + 4.1 }, { kind: 'wall', x: HOME + 7 }] }, wall: { reach: 4.2, stand: [{ kind: 'wall', x: HOME + 4.2 }] },
  ground: { reach: Y / Math.sin(AIM), aim: -AIM, stand: [{ kind: 'wall', x: HOME + 5.6 }] },
  far: { reach: 11, struck: 'person', view: 'far', stand: [{ kind: 'dummy', x: HOME + 11 }, { kind: 'wall', x: HOME + 14 }] },
  miss: { reach: range.max, struck: 'none', view: 'far', stand: [] } }

export const common = `
#define FIRE ${FIRE.toFixed(3)}
#define HOME (${HOME.toFixed(3)})
#define YY ${Y.toFixed(3)}
#define TAU 6.28318530718
#define FACE (HOME + uReach)
float shot(){ return uTime - FIRE; }
float size(){ return 1.; }
bool met(){ return uHit < .5; }                    // somebody answers with a stream of his own
vec3 hand(){ return vec3(HOME, YY, 0.); }
vec4 strikeAt(){ return vec4(FACE, YY, 0., met() ? ${WON.toFixed(2)} : FIRE + uReach/${SPEED.toFixed(1)}); }
float hit(){ return uTime - strikeAt().w; }
float struck(){ return missed() ? -9. : hit(); }
vec3 drift(float t){ return vec3(0.,0.,0.); }
float stop1(){ return met() ? ${(WON + 0.6).toFixed(2)} : ${STOP.toFixed(2)}; }      // when the caster lets it end
float touch(){ return uTime - FIRE - .5*uReach/${SPEED.toFixed(1)}; }                // since the two streams met
// How far the caster's stream has come at second t, metres from his hands.
float tipAt(float t){
  float run = max(t-FIRE,0.)*${SPEED.toFixed(1)}; if (!met()) return min(run, uReach);
  float k = smoothstep(0.,.7,t-FIRE-.5*uReach/${SPEED.toFixed(1)}), push = smoothstep(${PUSH.toFixed(2)},${WON.toFixed(2)},t);
  float hold = .5 + k*(.030*sin(t*3.1) + .014*sin(t*8.3) - .19*smoothstep(2.3,4.1,t));
  return min(run, uReach*mix(hold, 1., push*push)); }
float rear(){ return max(uTime-stop1(),0.)*15.; }
// Both ends of a stream, from its source to its tip: ours, and the one that answers. Equal ends = not there.
vec2 span(float who){
  float tip = tipAt(uTime); if (who < .5) return vec2(min(rear(),tip), tip);
  if (!met() || uTime > ${WON.toFixed(2)}) return vec2(0.,0.);
  float from1 = uReach - .20; return vec2(from1, min(from1, max(tip, from1 - max(shot(),0.)*${SPEED.toFixed(1)}))); }
float strain(){ return (1.+.30*uPower)*(met() ? smoothstep(0.,.25,touch())*(1.-smoothstep(0.,.12,uTime-${WON.toFixed(2)}))*(.75 + .35*smoothstep(2.6,4.6,uTime) + .7*pulse(touch()-.03,.12)) : missed() ? 0. : smoothstep(0.,.12,hit())*(1.-smoothstep(0.,.25,uTime-stop1()))*.75); }
float flick(float s){ return .72 + .56*noise2(vec2(uTime*17.+s, s*3.)); }
vec3 tint(float k, float who){           // 0 white hot, 1 dark: amber for the caster, cold for the other
  return who < .5 ? mix(mix(vec3(1.,.93,.78), vec3(1.,.50,.10), smoothstep(0.,.45,k)), vec3(.55,.06,.01), smoothstep(.45,1.,k)) : mix(mix(vec3(.84,.95,1.), vec3(.12,.46,1.), smoothstep(0.,.45,k)), vec3(.02,.05,.42), smoothstep(.45,1.,k)); }
`
export const light = `
vec4 lightAt(){ float tip = max(tipAt(uTime)-.25,.2); return vec4(HOME + mix(.1, tip, smoothstep(0.,.15,shot())), YY+.05, 0., shot() < 0. ? 5.*smoothstep(.1,1.2,uTime) : 11.*flick(3.)*(.45+strain())*(1.-smoothstep(0.,.45,uTime-stop1())) + 16.*pulse(struck()-.03,.16)); }
`
export const reacts = {
  person: { does: ['push', 'burn'], react: 'knockdown', strength: 0.8, push: [1, 0.15], power: { react: 'knockdown', strength: 1, push: [1, 0.35] } },
  wall: { react: 'burn', strength: 0.5, push: [1, 0], power: { react: 'crack', strength: 0.8 } },
  ground: { react: 'burn', strength: 0.5, push: [1, 0], power: { react: 'crack', strength: 0.8 } },
}
export const face = [[0, 'focus', .6], [1.2, 'strain', .6], [1.4, 'shout', 1], [2.3, 'strain', .8], [4.2, 'strain', 1], [4.8, 'roar', .8], [5.5, 'roar', 1], [6.4, 'spent', .8], [7.4, 'cold', .8], [8.3, 'calm', 1]]      // the caster's face: second, mood, how strong
export const interrupt = { can: true, pieces: { at: 'vec3(HOME + r.x*max(tipAt(uTime),.3), YY+(r.y-.5)*.16, (r.z-.5)*.16)', tint: [1, 0.56, 0.16], size: 0.06, speed: 2.4, count: 260 }, breaks: [{ from: 0, to: STOP, how: 'fade' }] }
export const strikes = () => WON
const at = (a, b) => `saturate((T-${a})*${b})`
export const lamp = { x: `0.2+(H < 0.5 ? 1 : 0)*(${at(FIRE, 6)}*(0.42*R-0.2)+pow(${at(PUSH, 1 / (WON - PUSH))},2.0)*0.55*R)+(H < 0.5 ? 0 : 1)*min(${SPEED}*max(T-${FIRE},0),R-0.5)`,
  strength: `5*saturate(T-0.1)*saturate((${FIRE + 0.2}-T)*5) + 14*${at(FIRE, 5)}*saturate((${WON + 0.6}-T)*3)*(0.8+0.2*sin(T*41.0))*((H < 0.5 ? 1 : 0)+(H < 0.5 ? 0 : 1)*saturate((${STOP + 0.4}-T)*3)) + (H < 0.5 ? 16 : 0)*exp(-pow((T-${WON}-0.03)/0.16, 2))`, color: [1, 0.72, 0.42] }
export const origin = [HOME, Y, 0]
export const flashes = [{ at: [HOME + 0.2, Y, 0], time: FIRE + 0.02, width: 0.12, strength: 12 }]

const both = (make) => { const m = mesh(); for (const who of [0, 1]) make(m, who); return m }
const grid = (m, nx, ny, at1) => { const f = m.position.length / 3; for (let i = 0; i <= nx; i++) for (let j = 0; j <= ny; j++) at1(i / nx, j / ny); for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) { const k = f + i * (ny + 1) + j; m.index.push(k, k + ny + 1, k + ny + 2, k, k + ny + 2, k + 1) } }
const streams = () => both((m, who) => grid(m, 40, 2, (u, v) => put(m, [u, 2 * v - 1, 0], [who])))
// What squirts out sideways where they press on each other: two crowns, each curling back over its own stream.
const crowns = () => both((m, who) => grid(m, 144, 7, (u, v) => put(m, [u, v, 0], [who])))
function forks() {               // lightning that licks the ground from the meeting point. p: along, side; a: which, how far out, which way, when
  const r = random(19), m = mesh()
  for (let i = 0; i < 9; i++) { const d = [i, 0.5 + 1.5 * r(), r() * tau, r()]; grid(m, 14, 1, (u, v) => put(m, [u, 2 * v - 1, 0], d)) }
  return m
}
function shed() {
  const r = random(37), list = []
  for (let i = 0; i < 900; i++) {        // thrown across the streams all through the struggle; their birthplace is where the two met at that second
    const b = FIRE + 0.14 + (WON - FIRE) * r(), a = r() * tau, v = 1.2 + 5.5 * r() ** 2.2
    list.push({ born: b, at: [0, 0, 0], velocity: [(r() - 0.5) * 2.2, Math.cos(a) * v + 0.6, Math.sin(a) * v], size: 0.006 + 0.011 * r() ** 2, life: 0.35 + 0.9 * r(), heat: 0.02 + 0.45 * r(), strength: (i % 3 === 0 ? -1 : 1) * (2.2 + 3.2 * r()), gravity: 3.2, drag: 1.4 })
  }
  for (let i = 0; i < 520; i++) {        // what it does to the one who loses
    const a = r() * tau, v = 0.8 + 8 * r() ** 2
    list.push({ born: 0.05 * r(), at: [-0.02, 0.7 * (r() - 0.5), 0.4 * (r() - 0.5)], velocity: [-v * (0.1 + 0.5 * r()), Math.sin(a) * v + 0.5, Math.cos(a) * v], size: 0.005 + 0.009 * r(), life: 0.5 + 1.1 * r(), heat: 0.05 + 0.5 * r(), strength: (i > 260 ? -1 : 1) * (51 + 2.4 * r()), gravity: 3, drag: 1.6 })
  }
  return sparks(list)
}

const from = (name, change = {}) => ({ ...small.find((x) => x.name === name), ...change })
export const layers = [
  { name: 'Streams', blend: 'add', mesh: streams(), place: `
    vec2 e = span(a.x); if (abs(e.y-e.x) < .03 || shot() < 0.) return vec3(0.,-50.,0.);
    return along(vec3(0.,YY,0.), vec2(HOME + mix(e.x,e.y,p.x), p.y*(.80+.2*uPower)));`, look: `
    float who = floor(a.x+.5); vec2 e = span(who); float X = mix(e.x,e.y,p.x), src = who < .5 ? 0. : uReach-.20, s = abs(X-src), d = abs(e.y-X), y = p.y*(.80+.2*uPower), t = uTime, seed = who*31.;
    float push = who < .5 ? smoothstep(4.3,5.2,t) : -.35*smoothstep(4.4,5.3,t), losing = who < .5 ? smoothstep(2.6,4.2,t)*(1.-smoothstep(4.6,5.0,t)) : smoothstep(4.7,5.1,t), press = exp(-d*(3.4-1.2*losing))*sat(strain())*(1.+.6*losing);
    float R = (.105+.085*uPower+.045*push)*pow(smoothstep(0.,.8,s),.6)*(1.+.13*sin(s*7.-t*27.)+.7*(fbm(vec2(s*2.4-t*10.,seed+4.))-.45)) + .17*press + .06*pow(.5+.5*sin(s*2.6-t*11.+seed),6.)*smoothstep(.3,1.,s) + .004;
    float mid1 = R*.7*(noise2(vec2(s*1.7-t*7.,seed+8.))-.5), z = (y-mid1)/R;
    float core = exp(-z*z*7.), body = exp(-z*z*1.1)*smoothstep(.22,.75,fbm(vec2(s*3.2-t*15., z*1.3+seed+20.))), on = 0.;
    for (int i=0; i<5; i++) {
      float k = float(i), turn = k*1.2566 + s*(2.2+.6*k) - t*(9.+k) + 5.*(noise2(vec2(s*1.3-t*5.,k*3.+seed+50.))-.5), wide = R*(1.35+.28*k) + .02, near1 = .5+.5*cos(turn), off = mid1 + wide*sin(turn)*(.25+1.3*noise2(vec2(s*2.1-t*8.,k*7.+seed))) + .09*(noise2(vec2(s*9.-t*21.,k*11.+seed))-.5);
      on += (bell((y-off)/(.005+.007*near1)) + .22*bell((y-off)/.035))*(.15+near1)*smoothstep(.38,.72,noise2(vec2(s*1.9-t*7.,k*5.+9.+seed))); }
    float tail = smoothstep(0.,.35,abs(X-e.x)+ (who < .5 && uTime < stop1() ? 1. : who > .5 ? 1. : 0.)), lead = strain() > .02 ? 1. : smoothstep(0.,.5,d);
    vec3 c = tint(.06,who)*core*1.5 + tint(.42,who)*body*1.25 + tint(.28,who)*on*1.5 + tint(.75,who)*exp(-abs(y)*6.)*.30*smoothstep(0.,1.1,s);
    return vec4(c*tail*lead*flick(who*9.)*(1.-smoothstep(.75,1.,abs(p.y)))*(1.+.6*uPower), 1.);` },

  // Where they press on each other it can only go sideways: ragged tongues of both colours, torn off at the rim.
  { name: 'Crowns', blend: 'add', mesh: crowns(), place: `
    float on = strain(); if (on < .02 || (a.x > .5 && !met())) return vec3(0.,-50.,0.);
    float at = p.x*TAU, r = p.y*(.75+.80*uPower+.40*smoothstep(3.,4.7,uTime))*(.22+1.5*pow(noise2(vec2(p.x*41., uTime*9.+a.x*8.+20.)),2.6)*(.3+1.2*noise2(vec2(p.x*5.+a.x*3., uTime*2.3+40.))))*min(on*1.6,1.3), side = a.x < .5 ? -1. : 1.;
    return vec3(HOME+tipAt(uTime) + side*(.015 + (.55*noise2(vec2(p.x*13.+a.x*5., uTime*4.)) - .06)*r) , YY + sin(at)*r, cos(at)*r);`, look: `
    float at = p.x*TAU, t = uTime; vec2 round1 = vec2(cos(at),sin(at));
    float n = fbm(round1*(2.6)+vec2(30.+a.x*9., 30.)+p.y*vec2(1.3,.7)-t*vec2(1.1,.6)), thread = pow(noise2(vec2(p.x*110., p.y*3.4-t*11.+a.x*5.)), 3.4)*4.2*(.35+1.1*noise2(vec2(p.x*17.+a.x*3.,t*5.))), edge = 1.-smoothstep(.25,1.,p.y+.55*(n-.4));
    return vec4(tint(sat(p.y*.85+.12-.25*thread), a.x)*(thread*smoothstep(.10,.55,noise2(vec2(p.x*38.+9.,p.y*6.-t*12.)))+.07*n)*edge*min(strain(),1.4)*(1.1-.7*p.y)*smoothstep(.0,.30,p.y+.12)*.95, 1.);` },

  { name: 'Forks', blend: 'add', mesh: forks(), place: `
    float beat = floor(uTime*9.+a.w*9.), on = strain(), h1 = hash(vec2(a.x*3.+1.,beat)), h2 = hash(vec2(a.x*5.+2.,beat+7.));
    if (on < .3 || h1 > .34+.25*uPower+.2*smoothstep(3.,4.6,uTime)) return vec3(0.,-50.,0.);
    vec3 from1 = vec3(HOME+tipAt(uTime)+(met() ? 0. : -.12),YY,0.), to1 = vec3(from1.x+cos(a.z+h2*3.)*a.y, 0., sin(a.z+h2*3.)*a.y); to1 = to1 + uDown*above(to1);
    float u = p.x, w = sin(u*3.14159); vec3 j = vec3(noise2(vec2(u*5.+beat*3.1,a.x)), noise2(vec2(u*5.+beat*1.7,a.x+20.)), noise2(vec2(u*5.+beat*2.3,a.x+40.)))-.5, j2 = vec3(noise2(vec2(u*19.+beat*3.1,a.x+60.)), noise2(vec2(u*19.+beat*1.7,a.x+80.)), noise2(vec2(u*19.+beat,a.x+90.)))-.5;
    vec3 c = mix(from1,to1,u) + (j*.75 + j2*.20)*w, dir = normalize(to1-from1), side = normalize(cross(uEye-c,dir));
    return c + side*p.y*(.030-.016*u);`, look: `
    float y = abs(p.y), life = fract(uTime*9.+a.w*9.), who = met() ? step(.5,hash(vec2(a.x,4.))) : 0.;
    return vec4((tint(.02,who)*exp(-y*y*60.)*2.4 + tint(.5,who)*exp(-y*4.)*.55)*(1.-life*life), 1.);` },

  // The floor below: lit cracks where the lightning lands, left glowing for a while.
  { name: 'Scorch', blend: 'add', mesh: card(0, -1.5, 1, 1.5, 24), place: `
    if (touch() < 0. || !met()) return vec3(0.,-50.,0.); return vec3(HOME + uReach*mix(.10,1.02,p.x), .012, p.y);`, look: `
    vec2 q = vec2(HOME+uReach*mix(.10,1.02,p.x), p.y); float X = q.x-HOME, t = uTime, seen = min(t,${WON.toFixed(2)});
    float near1 = exp(-pow((X-tipAt(seen))/1.0,2.))*smoothstep(0.,1.4,touch()), swept = smoothstep(uReach*.24,uReach*.36,X)*smoothstep(3.4,5.4,t), on = max(near1,swept*.8)*exp(-q.y*q.y*1.5);
    float vein = 1.-abs(fbm(q*2.1+30.)*2.-1.), fine = 1.-abs(fbm(q*5.3+60.)*2.-1.), line1 = smoothstep(.955,.995,vein)+.5*smoothstep(.965,.995,fine)*smoothstep(.80,.96,vein), cool1 = max(t-${WON.toFixed(2)},0.);
    return vec4(cooling(sat(.62+cool1*.3))*line1*on*2.2*exp(-cool1*1.1)*(1.-smoothstep(7.4,8.2,t))*(1.-smoothstep(1.1,1.5,abs(p.y))), 1.);` },

  // Light gathers in the palms, streams out of them, burns where it lands.
  { name: 'Heart', blend: 'add', glare: true, mesh: both((m, who) => { for (const g of [0, 1]) grid(m, 1, 1, (u, v) => put(m, [2 * u - 1, 2 * v - 1, 0], [who, g])) }), place: `
    bool tip = a.y > .5; if (tip && (a.x > .5 || (strain() < .02 && struck() < 0.))) return vec3(0.,-50.,0.);
    if (!tip && (a.x > .5 ? !met() || uTime > ${WON.toFixed(2)} : uTime > stop1()+.3)) return vec3(0.,-50.,0.);
    vec3 c = tip ? vec3(HOME+tipAt(uTime)-.02,YY,0.) : vec3(a.x < .5 ? HOME : FACE-.22, YY, 0.);
    return facing(c, p.xy*(tip ? .95+.35*uPower+.9*pulse(struck()-.03,.14) : shot() < 0. ? 1.05 : .42));`, look: `
    float t = uTime, r = length(p.xy);
    if (a.y > .5) { float k = strain()*flick(1.) + (met() ? 4.2*pulse(struck()-.03,.10) : 0.); return vec4((star(p.xy, .3+.25*sin(t*2.3), .55, met() ? vec3(1.,.84,.74) : vec3(1.,.62,.26))*k*.34 + streak(p.xy, vec3(1.,.70,.45))*k*.40), 1.); }
    float wide = shot() < 0. ? 2.5 : 1.; r *= wide; float born = smoothstep(.05,1.15,t), fire = smoothstep(0.,.1,shot()), at = atan(p.y,p.x), bend1 = fract((at + 1.1*r + t*.9)/TAU)*34., one = floor(bend1), luck = hash(vec2(one+3., a.x*7.+2.)), run = fract(r*.42 + t*(1.1+.7*luck) + luck*9.), pull = step(.45, hash(vec2(one+11., a.x*5.+floor(r*.42 + t*(1.1+.7*luck) + luck*9.))))*exp(-pow((fract(bend1)-.5)*r*5.5/(.42+.40*r),2.)*9.)*smoothstep(0.,.08,run)*pow(1.-run,3.)*(1.-fire)*smoothstep(.10,.30,r)*exp(-r*.55), swirl = noise2(vec2(r*7.+t*5., at*.0+3.+a.x*9.)), arms = pow(.5+.5*sin(at*3.+r*13.+t*9.),5.)*exp(-r*4.5)*(1.-fire);
    return vec4((tint(.05,a.x)*exp(-r*r*(90.-62.*born*(1.-fire)-40.*fire))*1.6 + tint(.30,a.x)*pull*4. + tint(.4,a.x)*(arms*1.5+exp(-r*7.)*.30*(.6+swirl)))*born*flick(a.x*5.)*(1.-.35*fire)*(1.-smoothstep(0.,.3,t-stop1()))*(1.-smoothstep(.7,1.,r/wide)), 1.);` },

  from('Crack', {}), from('Rubble', { mesh: rubble() }), from('Dust', { mesh: haze() }),
  { name: 'Ring', blend: 'add', mesh: card(-1.7, -1.7, 1.7, 1.7), place: `float t = met() && struck() < 0. ? touch() : struck(); if (t < 0. || t > 1.) return vec3(0.,-50.,0.); if (met() && struck() < 0.) return vec3(HOME+.5*uReach, YY+p.y, p.x); return strikeAt().xyz + onSurface(vec3(-.03, p.y, p.x));`, look: `
    float t = met() && struck() < 0. ? touch() : struck(), r = length(p.xy), at = atan(p.y,p.x), R = ease(t/.4)*(1.15+.3*uPower), broken = smoothstep(.40,.66, fbm(vec2(at*2.1+20., max(t,0.)*1.5)) + .22*exp(-t*12.));
    return vec4(cooling(sat(t*2.))*(bell((r-R)/(.014+.04*t)) + .20*exp(-max(0.,R-r)*8.)*step(r,R))*broken*2.6*exp(-t*7.), 1.);` },
  { name: 'Sparks', blend: 'add', mesh: shed(), place: `return sparkPlace(a.z > 1. ? vec3(HOME + tipAt(a.z), YY, 0.) + p + (tipAt(a.z) < uReach-.05 && !met() ? uDown*60. : vec3(0.,0.,0.)) : p, a, b, cc, 3.6);`, look: `return vec4(sparkLight(a, b, cc), 1.);` },

  // The air: it boils along the streams, is squeezed out where they meet, and is slapped away when they touch and when one breaks through.
  { name: 'Air', blend: 'air', bend: .05, mesh: card(0, -2.3, 1, 2.3, 48), place: `return along(vec3(0.,YY,-.02), vec2(HOME - 1.2 + p.x*(uReach+3.6), p.y));`, look: `
    float X = -1.2 + p.x*(uReach+3.6), y = p.y, t = uTime, tip = tipAt(t), on = smoothstep(0.,.15,shot())*(1.-smoothstep(0.,.5,t-stop1())), more = 1.+.4*uPower, far1 = met() && t < ${WON.toFixed(2)} ? uReach : tip;
    vec2 q = vec2(X-tip, y), o = vec2(0.,0.); float inside = smoothstep(-.1,.4,X-rear())*(1.-smoothstep(far1-.2,far1+.1,X)), dir = X < tip ? -1. : 1.;
    o += vec2(.02*sin(y*12.+X*3.), sign(y)*((.09+.03*sin(X*4.+dir*t*20.))+.10*(fbm(vec2(X*2.+dir*t*8.,abs(y)*3.+20.))-.45)))*exp(-abs(y)*2.4)*inside*on*more;
    o += airPull(vec2(X,y), .5, -.055*smoothstep(.1,1.2,t), .09*smoothstep(.1,1.2,t))*(1.-smoothstep(0.,.2,shot()));
    float s1 = strain(); o += (airPull(q, .55, .16*s1, .05*s1) + airWave(q, .35+1.7*fract(t*1.7), .18, .13*s1*(1.-fract(t*1.7))))*more;
    if (touch() > 0. && met()) o += airWave(vec2(X-.5*uReach,y), 2.8*ease(touch()/.7), .12+.16*touch(), .22*exp(-touch()*2.2)*more);
    if (struck() > 0.) o += airWave(vec2(X-uReach,y), 3.0*ease(struck()/.7), .20+.22*struck(), .32*exp(-struck()*2.)*more);
    return vec4(o*(1.-smoothstep(1.8,2.25,abs(y)))*smoothstep(0.,.05,p.x)*(1.-smoothstep(.95,1.,p.x)), 0., 1.);` },
]
