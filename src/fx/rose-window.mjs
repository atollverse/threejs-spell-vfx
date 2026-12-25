// Rose Window: a shield of light built like a gothic window. It draws itself, takes the blow in, cracks under it, and then dissolves into rising motes of light from where it was struck.
// It only guards: nothing goes back at the attacker. Empowered: five layers instead of three, and larger.
// Metres, y up, it faces +x. See shared.mjs for what the formulas may use.
import { random, mesh, put, card, sparks } from './shared.mjs'

export const set = 'mage', line = 'guard'
export const PLAY = 2, SECONDS = 4.6, has = { charge: true, power: true, hits: [] }
export const range = { min: 1, max: 5, endless: false }
const BLOW = 1.45, FADE = 2.05, MELT = 1.05, HOME = -1.34, Y = 1.25, HX = 0.04, HY = 0.08, tau = Math.PI * 2
// What it is for: somebody strikes at it. blow, ready, gone: film seconds of its own drawing; each outcome is a scene in which the dummy throws a bolt.
export const guard = { blow: BLOW, ready: 1.35, gone: FADE, close: 9 }
const attacked = (how, blow, seconds) => ({ reach: 4.6, struck: 'person', view: 'guard', seconds, guard: { how, blow }, stand: [{ kind: 'dummy', x: HOME + 4.6 }] })
export const scenes = { held: attacked('held', 2.3, 6), broken: attacked('broken', 2.3, 9), late: attacked('late', 0.75, 6) }

export const common = `
#define FADE ${FADE.toFixed(3)}
#define MELT ${MELT.toFixed(3)}
#define BLOW ${BLOW.toFixed(3)}
#define HOME (${HOME.toFixed(3)})
#define YY ${Y.toFixed(3)}
#define TAU 6.28318530718
#define FACE (HOME + uReach)
float blow(){ return uTime - BLOW; }
float size(){ return 1.; }
vec3 hand(){ return vec3(HOME, YY, 0.); }
vec4 strikeAt(){ return vec4(FACE, YY, 0., 1000.); }          // it strikes nobody
float hit(){ return -9.; }
float struck(){ return -9.; }
vec3 drift(float t){ return vec3(0.,0.,0.); }
// Seconds since this point of the shield dissolved: it goes from where the blow landed outwards. Below 0: still there.
float gone(vec2 p){ return uTime - FADE - (length(p-vec2(${HX},${HY})) + .22*(fbm(p*6.+31.)-.5))/MELT; }
float might(){ return smoothstep(.05,.9,uTime)*(.40 + .70*smoothstep(.5,1.35,uTime) + 1.0*pulse(blow()-.03,.12))*(1.-smoothstep(FADE,FADE+1.05,uTime)); }
// How far inside the shield a point is: pointed above, longer and pointed below. p: across, up.
float inside(vec2 p){
  float low = max(-p.y-.05,0.)/.80, high = max(p.y-.34,0.)/.36, w = .48*(1.-pow(min(low,1.),2.1))*(1.-pow(min(high,1.),1.7));
  return p.y > .70 ? -length(vec2(p.x, p.y-.70)) : p.y < -.85 ? -length(vec2(p.x, p.y+.85)) : (w - abs(p.x))*(1.-.35*step(.34,p.y)-.30*step(.4,low)); }
float stroke(float d, float w){ return 1.-smoothstep(w, w+.0035, abs(d)); }
// The ribs of the window: tall crossing arches above, a leaded lattice below.
float ribs(vec2 p, float s){
  float on = 0., w = .0050;
  for (int i=0; i<5; i++) {
    float c = (float(i)-2.)*.24*s;
    if (p.y > -.12) on = max(on, max(stroke(length(vec2(p.x-c-.30*s, p.y+.12)) - .30*s, w), stroke(length(vec2(p.x-c+.30*s, p.y+.12)) - .30*s, w)));
    if (p.y > -.60 && p.y < -.12) on = max(on, stroke(p.x-c, w)); }
  vec2 q = vec2(p.x + p.y*.62, p.x - p.y*.62)/(.24*s), f = abs(q - floor(q+.5))*.24*s;
  if (p.y < -.12) on = max(on, .55*max(stroke(f.x, w*.4), stroke(f.y, w*.4)));
  on = max(on, stroke(length(p-vec2(0.,.30)) - .105*s, w)); on = max(on, stroke(p.y+.12, w));
  return on; }
float web(vec2 p){           // cracks around where the blow lands
  float r = length(p), at = atan(p.y,p.x), on = 0.;
  for (int i=0; i<9; i++) { float go = float(i)*.698 + .5*hash(vec2(float(i),6.)) + .7*(noise2(vec2(r*12.+float(i)*4.,3.))-.5); if (cos(at-go) > 0.) on = max(on, stroke(abs(sin((at-go)*.5))*2.*r, .0030)); }
  on = max(on, stroke(r-.10-.05*noise2(vec2(at*3.+20.,1.)), .002)); on = max(on, stroke(r-.24-.09*noise2(vec2(at*3.+20.,7.)), .002));
  return on; }
float sheet(float k){ return k < 2.5 || uPower > .5 ? 1. : 0.; }
vec3 pane(vec2 p, float k){          // where a point of layer k stands: the layers hang behind each other, sway, and lock together before the wave
  float lock = smoothstep(BLOW-.35,BLOW-.10,uTime)*1., gap = mix(.17,.07,lock), a = (k-1.)*.10*sin(uTime*1.3+k*2.)*(1.-lock), s = (1.-.075*k)*(1.+.36*uPower);
  float back = -.10*exp(-max(blow(),0.)*7.)*step(0.,blow());
  vec2 q = vec2(cos(a)*p.x - sin(a)*p.y, sin(a)*p.x + cos(a)*p.y)*s;
  return vec3(HOME + .22 - k*gap + back + .10*q.x*q.x, YY + q.y + .02, q.x); }
`
export const light = `
vec4 lightAt(){ return vec4(HOME+.5, YY, 0., 5.*might() + 14.*pulse(blow()-.03,.12)); }
`
export const face = [[0, 'focus', .5], [1.2, 'brace', .5], [1.46, 'brace', 1], [2.0, 'strain', .6], [2.7, 'cold', .8], [4.2, 'calm', 1]]      // the caster's face: second, mood, how strong
export const interrupt = { can: false, why: 'guard', pieces: { at: 'vec3(HOME+.30, YY-.72+1.40*r.y, (r.x-.5)*.86*(1.-.6*abs(r.y-.55)))', tint: [1, .60, .24], size: .08, speed: 2.2, count: 320 } }         // it is there to be struck
export const strikes = () => 1000
// How much of a body it covers (crowd.mjs): the outline of inside(), metres over the floor.
export const covers = { at: .52, turns: 60, low: Y - .85, high: Y + .70, half: (h) => { const y = h - Y, low = Math.max(-y - .05, 0) / .80, high = Math.max(y - .34, 0) / .36; return .48 * Math.max(0, 1 - Math.min(low, 1) ** 2.1) * Math.max(0, 1 - Math.min(high, 1) ** 1.7) } }
export const lamp = { x: '0.5', strength: `5*saturate(T*1.5-0.1)*saturate((${FADE + 0.95}-T)*1.2) + 14*exp(-pow((T-${BLOW}-0.03)/0.12, 2))`, color: [1, 0.66, 0.32] }
export const origin = [HOME, Y, 0]
export const flashes = [{ at: [HOME + 0.4, Y, 0], time: BLOW + 0.03, width: 0.12, strength: 14 }]

function panes(n) {
  const m = mesh(), N = 14
  for (let k = 0; k < n; k++) {
    const first = m.position.length / 3
    for (let i = 0; i <= N; i++) for (let j = 0; j <= N; j++) put(m, [-0.75 + (1.5 * i) / N, -1.1 + (2.05 * j) / N, 0], [k])
    for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) { const f = first + i * (N + 1) + j; m.index.push(f, f + N + 1, f + N + 2, f, f + N + 2, f + 1) }
  }
  return m
}
const half = (y) => { const low = Math.min(Math.max(-y - 0.05, 0) / 0.8, 1), high = Math.min(Math.max(y - 0.34, 0) / 0.36, 1); return 0.48 * (1 - low ** 2.1) * (1 - high ** 1.7) }
function shed() {
  const r = random(71), list = [], spark = (born, at, velocity, size, life, heat, strength, gravity, drag) => list.push({ born, at, velocity, size: size * 0.8, life, heat, strength, gravity, drag })
  for (let i = 0; i < 190; i++) {            // shed from the rim while it stands
    const y = -0.8 + 1.45 * r(), side = r() < 0.5 ? -1 : 1
    spark(0.25 + 2.3 * r(), [HOME + 0.2, Y + y, side * half(y)], [0.1 * (r() - 0.5), -0.05 + 0.25 * (r() - 0.5), side * 0.25 * r()], 0.004 + 0.004 * r(), 0.4 + 0.6 * r(), 0.2 + 0.4 * r(), 1.4 + r(), 0.35, 1)
  }
  for (let i = 0; i < 210; i++) {            // the blow it stops: thrown off along the shield, not back at the attacker
    const a = r() * tau, v = 0.5 + 4.2 * r() ** 2
    spark(BLOW + 0.06 * r(), [HOME + 0.28, Y + 0.1, 0.04], [0.5 * r(), Math.sin(a) * v + 0.2, Math.cos(a) * v], 0.005 + 0.009 * r() ** 2, 0.4 + 0.9 * r(), 0.05 + 0.5 * r(), 1.6 + 2.2 * r(), 1.1, 2)
  }
  for (let i = 0; i < 620; i++) {            // what it dissolves into: motes that hang and rise, born as the edge passes them
    const big = i > 400 ? 1.36 : 1, y = -0.84 + 1.54 * r(), z = half(y) * (2 * r() - 1), far = Math.hypot(z - HX, y - HY)
    spark(FADE + far / MELT + 0.12 * (r() - 0.3), [HOME + 0.22 - 0.2 * r(), Y + y * big, z * big], [-0.16 + 0.22 * r(), 0.15 + 0.5 * r(), 0.45 * z + 0.3 * (r() - 0.5)], 0.004 + 0.006 * r() ** 2, 0.7 + 1.0 * r(), 0.1 + 0.4 * r(), (big > 1 ? -1 : 1) * (1.2 + 1.6 * r()), -0.25, 0.9)
  }
  return sparks(list)
}

export const layers = [
  { name: 'Panes', blend: 'over', mesh: panes(5), place: `if (uTime > FADE + 1.5 || sheet(a.x) < .5) return vec3(0.,-50.,0.); return pane(p.xy, a.x);`, look: `
    float k = a.x, off = gone(p.xy) - .05*k, d = inside(p.xy), born = uTime - .05 - .16*k, reach1 = 1.35*smoothstep(0.,1.10,born), r = length(p.xy - vec2(0.,-.05)) + .10*(fbm(p.xy*7.+20.)-.5);
    if (born < 0. || off > .09) return vec4(0.,0.,0.,0.);
    float drawn = 1.-smoothstep(reach1-.03,reach1,r), edge = bell((r-reach1)/.035)*(1.-smoothstep(.5,.8,born)), m = might();
    float rim = stroke(d-.010, .0075) + .7*stroke(d-.045, .0025), rib = (k < .5 ? ribs(p.xy, 1.) : k < 1.5 ? .8*max(stroke(length(p.xy-vec2(0.,.05))-.30, .003), stroke(length(p.xy-vec2(0.,.05))-.335, .002)) : .5*stroke(d-.09-.03*k, .002))*step(0.,d), halo = exp(-abs(d)*24.)*.20 + exp(-max(-d,0.)*9.)*step(d,0.)*.055*(1.-smoothstep(.10,.22,-d));
    float run = .6 + .4*sin(p.y*9. - uTime*5. + k*2. + p.x*5.), glass = step(0.,d)*(.030 + .045*fbm(p.xy*5.+uTime*.15+k*9.+10.));
    vec2 h = p.xy - vec2(.04,.08); float t = blow(), grow = ease(t/.12)*.62;
    float crack = t > 0. && k < 1.5 ? web(h)*step(length(h),grow)*step(0.,d) : 0., ripple = t > 0. ? bell((length(h)-1.5*t)/.05)*exp(-t*3.)*step(0.,d) : 0.;
    float weight = 1./(1.+.9*k), stay = 1.-smoothstep(0.,.05,off), burn = bell((off-.01)/.05)*step(-.03,d);
    vec3 gold = vec3(1.,.62,.24), c = gold*((rim*1.9 + rib*(.62+.5*run))*weight + halo*weight + glass*weight + 0.)*m*drawn + vec3(.35,.70,1.25)*ripple*(1.3 + 2.2*rib)*weight;      // the cold of the blow runs out through the ribs and is lost
    c += vec3(1.,.86,.62)*edge*(rib*2.+rim*2.+.25)*step(-.02,d);
    c += vec3(1.,.24,.05)*crack*3.4 + vec3(1.,.30,.07)*exp(-dot(h,h)*26.)*exp(-max(t,0.)*2.6)*step(0.,t)*step(0.,d)*step(k,.5)*1.1;
    c = c*stay + vec3(1.,.74,.38)*burn*(.9 + 1.6*rib + 1.6*rim)*weight;
    return vec4(c, sat((rim*.75+rib*.60)*weight*drawn + step(0.,d)*(.20*weight+.03)*drawn + halo*1.2*weight*drawn)*stay);` },

  { name: 'Flash', blend: 'add', glare: true, mesh: card(-1, -1, 1, 1), place: `return facing(vec3(HOME+.42,YY+.10,.04), p.xy*.60);`, look: `
    float k = 3.4*pulse(blow()-.02,.10);
    return vec4(star(p.xy, .3, 1.3, vec3(1.,.62,.26))*k + streak(p.xy, vec3(1.,.64,.28))*k*.8, 1.);` },
  { name: 'Sparks', blend: 'add', mesh: shed(), place: `return sparkPlace(p, a, b, cc, 4.4);`, look: `return vec4(sparkLight(a, b, cc), 1.);` },

  // The air: it trembles round the rim while the shield stands, is struck like a gong by the blow, and shivers upwards as the light leaves it.
  { name: 'Air', blend: 'air', bend: .05, mesh: card(HOME - 2.2, -2.4, HOME + 3.4, 2.4, 40), place: `return along(vec3(0.,YY,-.02), p.xy);`, look: `
    vec2 q = vec2(p.x-HOME-.3, p.y), o = vec2(0.,0.); float r = length(q)+.0001, t = blow(), g = uTime - FADE, more = 1.+.5*uPower;
    o += airPull(q, .95, -.05*might(), .09*might()) + airBoil(q*2., uTime*2., .07*might())*bell((r-.9)/.35);
    if (t > 0.) o += airWave(q, 3.0*ease(t/.8), .20+.22*t, .30*exp(-t*2.0)*more) + airWave(q, 2.3*ease(max(t-.12,0.)/.8), .14+.15*t, .16*exp(-t*2.2)*more);
    if (g > 0.) o += airBoil(vec2(q.x*2.4, q.y*1.6-uTime*1.4), uTime*2., .16*smoothstep(0.,.3,g)*(1.-smoothstep(.7,1.7,g))*more)*exp(-dot(q*vec2(1.5,.8),q)*1.4);
    return vec4(o*(1.-smoothstep(1.9,2.35,abs(p.y)))*smoothstep(HOME-2.15,HOME-1.6,p.x)*(1.-smoothstep(HOME+2.8,HOME+3.35,p.x)), 0., 1.);` },
]
