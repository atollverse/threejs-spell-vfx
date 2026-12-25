// Crescent: three cuts of a blade let go one after another; each leaves the hand as a crescent as thin as paper, with torn strands of light behind it, splits the air and scores whatever it meets.
// Empowered: larger, and the last cut is crossed by a fourth. A person is cut through and thrown; wall and ground keep glowing scores; nothing there: it frays away at the end of its range.
// A blow of the melee set: no wind-up, no ball in the hand; the cut is there with the swing.
// Metres, y up, it flies along +x. See shared.mjs for what the formulas may use.
import { random, mesh, put, card, sparks, lumps } from './shared.mjs'

export const set = 'sword'
export const PLAY = 1.35, SECONDS = 4.8, has = { charge: false, power: true, hits: ['person', 'wall', 'ground'] }, line = 'blade'
export const range = { min: 1.5, max: 12, endless: false }
const HOME = -1.34, Y = 1.25, SPEED = 13, OUT = 0.05, BORN = [0.22, 0.56, 1.08, 1.17], AIM = 0.4, tau = Math.PI * 2
export const scenes = { person: { reach: 3.1, stand: [{ kind: 'dummy', x: HOME + 3.1 }, { kind: 'wall', x: HOME + 5.2 }] }, wall: { reach: 3.66, stand: [{ kind: 'wall', x: HOME + 3.66 }] },
  ground: { reach: Y / Math.sin(AIM), aim: -AIM, stand: [{ kind: 'wall', x: HOME + 5.2 }] },
  far: { reach: 10, struck: 'person', view: 'far', stand: [{ kind: 'dummy', x: HOME + 10 }, { kind: 'wall', x: HOME + 13 }] },
  miss: { reach: range.max, struck: 'none', view: 'far', stand: [] } }
const HIDE = 'return vec3(0.,-50.,0.);'

export const common = `
#define HOME (${HOME.toFixed(3)})
#define YY ${Y.toFixed(3)}
#define TAU 6.28318530718
#define FACE (HOME + uReach)
#define SPEED ${SPEED.toFixed(2)}
#define LAST ${BORN[2].toFixed(3)}
float size(){ return 1.; }
vec3 hand(){ return vec3(HOME, YY, 0.); }
vec4 strikeAt(){ return vec4(FACE, YY, 0., LAST + ${OUT.toFixed(3)} + uReach/SPEED); }
float hit(){ return uTime - strikeAt().w; }
vec3 drift(float t){ return vec3(0.,0.,0.); }
float bornAt(float k){ return k < .5 ? ${BORN[0].toFixed(3)} : k < 1.5 ? ${BORN[1].toFixed(3)} : k < 2.5 ? LAST : ${BORN[3].toFixed(3)}; }
float rollOf(float k){ return k < .5 ? .62 : k < 1.5 ? -.70 : k < 2.5 ? .10 : 1.22; }
float sizeOf(float k){ return (k < .5 ? .80 : k < 1.5 ? .92 : 1.42)*(1.+.30*uPower); }
bool idle(float k){ return k > 2.5 && uPower < .5; }
vec3 axis(float k){ return vec3(0., cos(rollOf(k)), sin(rollOf(k))); }
float gone(float k){ return SPEED*max(uTime - bornAt(k) - ${OUT.toFixed(3)}, 0.); }                      // metres its front has flown
float since(float k){ return uTime - bornAt(k) - ${OUT.toFixed(3)} - uReach/SPEED; }      // since it struck
float past(float k){ return missed() ? 1.-smoothstep(uReach-3.5, uReach, gone(k)) : hard() ? 1. : 1.-smoothstep(uReach+.7, uReach+1.9, gone(k)); }
// A point of a crescent: s -1 to 1 from tip to tip, back 0 on the cutting edge to 1 at the end of its torn strands.
vec3 moon(float s, float back, float k){
  float R = sizeOf(k)*(.45+.55*ease((uTime-bornAt(k)+.10)/.22)), f = s*1.28, deep = .10*R + .95*R*pow(cos(s*1.5708),1.6)*(.55+.45*sat(gone(k)*.4));
  return hand() + vec3(gone(k) + R*(cos(f)-1.) + .12 - back*deep, 0., 0.) + axis(k)*(R*1.12*sin(f)*(1.+.16*back)) - cross(axis(k),vec3(1.,0.,0.))*(.62*deep*pow(back+.0001,.8)); }      // hollow like a sickle and turned to the eye: from behind the caster a flat one is only a line
vec3 steel(float k){ return mix(mix(vec3(.95,.98,1.), vec3(.34,.62,1.), smoothstep(0.,.45,k)), vec3(.10,.16,.62), smoothstep(.45,1.,k)); }

vec3 floorAt(vec3 c){ return c + uDown*(above(c)-.012); }
vec3 site(){ return hard() ? strikeAt().xyz : floorAt(vec3(FACE+.1, YY, 0.)); }
vec3 outward(){ return hard() ? uNormal : -uDown; }
vec3 flat1(vec2 q){ vec3 n = outward(), t = normalize(cross(n, vec3(0.,0.,1.))); return t*q.x + vec3(0.,0.,1.)*q.y; }
`
export const light = `
vec4 lightAt(){ float k = uTime < ${(BORN[1] - 0.06).toFixed(2)} ? 0. : uTime < ${(BORN[2] - 0.06).toFixed(2)} ? 1. : 2.;
  vec3 c = hand() + vec3(min(gone(k), uReach-.25), .1, .45);
  float fly = step(bornAt(k)-.04, uTime)*past(k)*(1.-smoothstep(0.,.25,since(k)));
  return vec4(c, (k > 1.5 ? 13. : 7.)*fly*(1.+.5*uPower) + (missed() ? 0. : k > 1.5 ? 26. : 9.)*pulse(max(since(k),0.),.12)*step(0.,since(k))); }
`
export const reacts = {
  person: { does: ['push'], react: 'stagger', strength: 0.7, push: [1, 0.05], power: { react: 'knockdown', strength: 1, push: [1, 0.3] } },
  wall: { react: 'crack', strength: 0.45, push: [0.6, 0], power: { react: 'break', strength: 0.8 } }, ground: { react: 'crack', strength: 0.45, push: [0.6, 0], power: { react: 'break', strength: 0.8 } },
}
export const face = [[0, 'strain', .7], [0.3, 'focus', .8], [0.56, 'strain', .8], [0.8, 'cold', .8], [1.05, 'roar', .8], [1.5, 'contempt', .5], [2.6, 'calm', 1]]      // short and sharp, no show
// Three quick cuts: a blow between them ends the rest; what has left the hand flies on, so only until the last one is let go.
export const interrupt = { can: true, pieces: { at: 'hand() + vec3(cos(r.x*TAU)*.5, sin(r.x*TAU)*.6, (r.y-.5)*.3)', tint: [.35, .62, 1], size: .07, speed: 2.4, count: 200 }, breaks: [{ from: 0, to: BORN[2], how: 'fade', show: 0.5 }] }
export const strikes = (reach) => BORN[2] + OUT + reach / SPEED
const G = (at, w, high) => `${high}*exp(-pow((T-${at})/${w}, 2))`
export const lamp = { x: `R*saturate((T-${BORN[2] + OUT})/(R/${SPEED}))`,
  strength: `${G(BORN[0] + 0.12, 0.13, 7)} + ${G(BORN[1] + 0.12, 0.13, 7)} + 13*saturate((T-${BORN[2] - 0.04})*30)*saturate((${BORN[2] + OUT + 0.2}+R/${SPEED}-T)*8) + (H < 1.5 ? 26 : 0)*exp(-pow((T-${BORN[2] + OUT}-R/${SPEED})/0.12, 2))`, color: [0.42, 0.68, 1] }
export const origin = [HOME, Y, 0]
export const flashes = BORN.slice(0, 3).map((t, k) => ({ at: [HOME, Y, 0.12], time: t + 0.03, width: 0.07, strength: k > 1 ? 13 : 7 }))

function grid(nu, nv, n) {
  const m = mesh()
  for (let k = 0; k < n; k++) {
    const first = m.position.length / 3
    for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) put(m, [(2 * i) / nu - 1, j / nv, 0], [k])
    for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const q = first + i * (nv + 1) + j; m.index.push(q, q + nv + 1, q + nv + 2, q, q + nv + 2, q + 1) }
  }
  return m
}
function shed() {
  const r = random(29), list = [], spark = (born, at, velocity, size, life, heat, strength, gravity, drag) => list.push({ born, at, velocity, size, life, heat, strength, gravity, drag })
  for (const k of [0, 1, 2]) for (let i = 0; i < 70; i++) {      // torn off the edge as it is let go
    const s = 2 * r() - 1, R = k > 1 ? 1.4 : 0.85, roll = [0.62, -0.7, 0.1][k], h = R * Math.sin(1.28 * s), v = 1 + 5 * r() ** 2
    spark(BORN[k] + 0.05 * r(), [HOME + 0.1 + R * (Math.cos(1.28 * s) - 1), Y + h * Math.cos(roll), h * Math.sin(roll)], [v, (r() - 0.4) * 1.6, (r() - 0.5) * 2], 0.003 + 0.004 * r(), 0.2 + 0.4 * r(), 0.1 + 0.5 * r(), 1.5 + 1.5 * r(), 3, 2.5)
  }
  for (let i = 0; i < 260; i++) {            // struck from the floor by the great one, all along its way
    const x = 0.5 + 11 * r(), v = 0.6 + 2.6 * r() ** 2
    spark(BORN[2] + OUT + x / SPEED, [HOME + x, 0.02, -0.12 + 0.05 * (r() - 0.5)], [v * 1.4, v * (0.5 + r()), (r() - 0.5) * v * 1.4], 0.004 + 0.006 * r() ** 2, 0.4 + 0.9 * r(), 0.25 + 0.5 * r(), 41.2 + 2.2 * r(), 6, 1.2)
  }
  const cut = (n, born, roll, long, code, power) => {
    for (let i = 0; i < n; i++) {
      const s = (2 * r() - 1) * long, v = power * (0.6 + 5 * r() ** 2), wall = code === 30
      spark(born + 0.03 * r(), [wall ? -0.04 : 0.05, s * Math.cos(roll), s * Math.sin(roll)], [wall ? -v * (0.3 + 0.8 * r()) : v * (0.5 + 0.7 * r()), (r() - 0.35) * v * 0.9 + s, (r() - 0.5) * v * 1.2], 0.004 + 0.007 * r() ** 2, 0.4 + 1.0 * r(), 0.05 + 0.6 * r(), code + 1.3 + 2.6 * r(), 6, 1.6)
    }
  }
  const early = (k) => BORN[k] - BORN[2]
  cut(110, early(0), 0.62, 0.6, 20, 0.7), cut(110, early(1), -0.7, 0.6, 20, 0.7), cut(330, 0, 0.1, 0.9, 20, 1.1)
  cut(120, early(0), 0.62, 0.7, 30, 0.8), cut(120, early(1), -0.7, 0.7, 30, 0.8), cut(360, 0, 0.1, 1.1, 30, 1.2)
  return sparks(list)
}
function chips() {
  const r = random(37), list = []
  for (let i = 0; i < 130; i++) {            // broken out along the great cut
    const s = 2.2 * (r() - 0.5), v = 0.5 + 1.8 * r()
    list.push({ at: [s, 0.12 * (r() - 0.5), 0], born: 0.03 * r(), velocity: [(r() - 0.5) * 1.6, (r() - 0.5) * 2.4, 0.8 + 2.6 * r() ** 1.5 * v], life: 1.1 + 0.9 * r(), spin: [0, 0, 0].map(() => 18 * (r() - 0.5)), size: (r() < 0.16 ? 0.055 : 0.018) * (0.6 + 0.8 * r()) })
  }
  return lumps(list, r)
}
function puffs() {
  const r = random(5), m = mesh()
  for (let i = 0; i < 34; i++) {             // a: corner, seed, birth as metres of the way (below 0: at the strike); b: drift, life; cc.x size
    const run = i < 22, way = run ? 0.7 + i * 0.52 : -1, a = r() * tau
    const n = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, y]) => put(m, [run ? 0 : (r(), 0.9 * Math.cos(a)), run ? 0 : 0.35 * Math.sin(a), 0], [x, y, 20 * i * 0.37, way, 0.7 * Math.cos(a), 0.5 * Math.sin(a), 0.2 + 0.3 * (i % 5) / 5, 0.9 + 0.7 * ((i * 7) % 10) / 10, 0.20 + 0.16 * ((i * 3) % 7) / 7]))
    m.index.push(n[0], n[1], n[2], n[0], n[2], n[3])
  }
  return m
}

export const layers = [
  // The crescents: a hairline of white heat, behind it torn silk.
  { name: 'Moons', blend: 'over', mesh: grid(72, 8, 4), place: `
    float k = a.x; if (idle(k) || uTime < bornAt(k)-.10 || past(k) <= 0. || (hard() && since(k) > .22)) ${HIDE}
    float back = p.y*p.y; vec3 c = moon(p.x, back, k);
    return c + axis(k)*(fbm(vec2(p.x*5.+k*9.+20., back*3.-uTime*7.+30.))-.45)*.22*back*sizeOf(k) + cross(axis(k),vec3(1.,0.,0.))*(fbm(vec2(p.x*4.+k*5.+60., back*2.-uTime*5.+30.))-.45)*.30*back*sizeOf(k);`, look: `
    float k = a.x, s = clamp(p.x,-1.,1.), back = sat(p.y*p.y), R = sizeOf(k), t = uTime - bornAt(k), ends = 1.-smoothstep(.80,1.,abs(s)), drawn = 1.-smoothstep(-.12,.0, s*.5-.5+1.-sat((t+.10)/.13)*1.12);
    if (hard() && dot(world-strikeAt().xyz, uNormal) < -.03) return vec4(0.,0.,0.,0.);
    float thread = fbm(vec2(s*R*17.+k*7.+40., back*1.6-uTime*5.+20.)), fine = noise2(vec2(s*R*70.+k*11.+90., back*3.-uTime*9.+50.)), long1 = .22+.95*pow(noise2(vec2(s*R*5.+k*13.+20., uTime*3.)),1.5), far1 = sat(back/long1), silk = smoothstep(.40+.26*far1,.66+.26*far1, thread*.72+fine*.40)*pow(1.-far1,.8);
    float edge = exp(-back*190.), heat = exp(-back*26.), haze1 = exp(-back*4.5), on = ends*drawn*past(k);
    vec3 c = vec3(1.,1.,1.)*edge*9. + steel(.18)*heat*2.6*(.6+.7*thread) + steel(.30+.65*far1)*silk*2.1 + steel(.72)*haze1*.62;
    float solid1 = sat(edge + heat*.75 + silk*.80 + haze1*.72);
    return vec4(c*on*(1.+.35*uPower), solid1*on);` },

  // What stays: clean glowing scores in the wall, the ground and along the floor. On a body only a flash.
  { name: 'Scores', blend: 'over', mesh: grid(60, 2, 5), place: `
    float k = a.x, w = p.y*2.-1.;
    if (k > 3.5) { if (uHit > .5 && uHit < 1.5 && abs(uNormal.x) < .8) ${HIDE}
      float x = mix(.5, min(gone(2.), missed() ? uReach-1.2 : uReach + (hard() ? 0. : 1.2)), p.x*.5+.5); vec3 c = hand()+vec3(max(x,.5),0.,-.12+.05*(noise2(vec2(x*2.+20.,3.))-.5)); return floorAt(c) + vec3(0.,0.,1.)*w*.16; }
    if (idle(k) || since(k) < 0. || missed()) ${HIDE}
    float L = sizeOf(k)*(hard() ? .98 : .62), q = p.x*L; vec3 e = axis(k);
    if (hard()) return strikeAt().xyz + onSurface(vec3(-.014-.002*k, e.y*q - e.z*w*.17, e.z*q + e.y*w*.17));
    vec3 c = vec3(FACE-.10,YY-.02,0.) + e*q; return c + normalize(cross(uEye-c, e))*w*.10;`, look: `
    float k = a.x, w = abs(p.y*2.-1.), long1 = k > 3.5 ? 6. : 2.*sizeOf(k), x = p.x*long1, rag = noise2(vec2(x*9.+k*7.+30.,2.)), t = k > 3.5 ? uTime-LAST-${OUT.toFixed(2)}-(p.x*.5+.5)*uReach/SPEED : since(k), flesh = k < 3.5 && uHit < .5 ? 1. : 0.;
    if (t < 0.) return vec4(0.,0.,0.,0.);
    float ends = pow(max(1.-p.x*p.x,0.),.5), thin = (.05+.07*rag)*(k > 3.5 ? .8 : 1.)*(.25+.75*ends), cut1 = 1.-smoothstep(thin,thin+.05,w), glow1 = exp(-w*w*9.), age = sat(t/2.1), dead = flesh > .5 ? 1.-smoothstep(.05,.30,t) : 1.-smoothstep(2.4,3.3,t);
    vec3 hot = mix(mix(vec3(1.,1.,1.),steel(.3),sat(t*6.)), cooling(sat(.25+age*.9)), smoothstep(.10,.5,t))*exp(-t*1.25);
    float soot = (1.-flesh)*(cut1*.94 + .42*glow1*smoothstep(.35,.75,fbm(vec2(x*5.+20.,w*2.+k*4.))))*ends;
    vec3 c = hot*(cut1*5.2*(.5+.8*rag) + glow1*.55*exp(-t*3.)) + steel(.4)*glow1*2.4*exp(-t*13.);
    return vec4(c*ends*dead, sat(soot)*dead);` },

  { name: 'Chips', blend: 'solid', mesh: chips(), place: `
    float t = hit() - a.w; if (t < 0. || t > b.w || missed()) ${HIDE}
    vec3 at = site() + (hard() ? onSurface(vec3(0.,p.x,p.y)) : flat1(p.xy)) + (flat1(b.xy) + outward()*b.z*(hard() ? .9 : .55))*(1.+.4*uPower)*t + uDown*(4.4*t*t); at -= uDown*max(0., .012 - above(at));
    float turn = length(cc.xyz)*min(t,.8); vec3 n = normalize(cc.xyz); return at + (a.xyz*cos(turn) + cross(n,a.xyz)*sin(turn) + n*dot(n,a.xyz)*(1.-cos(turn)))*cc.w*(1.-smoothstep(b.w-.3,b.w,t));`, look: `
    vec3 n = normalize(cross(dFdx(world), dFdy(world)) + vec3(0.,0.,.000001)); if (dot(n, uEye - world) < 0.) n = -n;
    float key = .25+.75*max(0.,dot(n,normalize(vec3(-.3,0.,.5) - uDown*.8))), rough = fbm(world.xy*30. + world.z*22. + 90.);
    return vec4(vec3(.12,.12,.122)*key*(.4+1.1*rough) + steel(.35)*max(0.,dot(n,normalize(site()+outward()*.2-world)))*1.3*exp(-max(hit(),0.)*5.), 1.);` },

  { name: 'Dust', blend: 'over', mesh: puffs(), place: `
    bool run = a.w > 0.; float t = run ? uTime-LAST-${OUT.toFixed(2)}-a.w/SPEED : hit(); if (t < 0. || t > b.w || (run && (a.w > uReach+1. || (hard() && a.w > uReach-.2))) || (!run && missed())) ${HIDE}
    vec3 c = run ? floorAt(hand()+vec3(a.w,0.,-.12)) + vec3(.8*b.x+.5,0.,b.y)*(1.-exp(-t*3.))*.4 - uDown*(.05+b.z*(1.-exp(-t*2.))*.8) : site() + (hard() ? onSurface(vec3(0.,p.x,p.y)) : flat1(p.xy)) + (flat1(b.xy)+outward()*b.z*1.6)*(1.-exp(-t*2.6))*.6;
    return facing(c, a.xy*cc.x*(.5+1.6*ease(t/b.w)));`, look: `
    float t = a.w > 0. ? uTime-LAST-${OUT.toFixed(2)}-a.w/SPEED : hit(), age = t/b.w, d = length(a.xy); if (t < 0. || age > 1. || d > .98) return vec4(0.,0.,0.,0.);
    float n = fbm(a.xy*1.7+a.z+vec2(0.,-t*.3)+20.), puff = smoothstep(.36,.80, n + .42*(1.-d))*(1.-smoothstep(.55,.98,d)), alpha = .30*puff*smoothstep(0.,.05,t)*pow(1.-age,1.6);
    return vec4((vec3(.085,.084,.083)*(.7+.6*n) + steel(.4)*.45*exp(-t*9.))*alpha, alpha);` },

  { name: 'Flash', blend: 'add', glare: true, mesh: card(-1, -1, 1, 1), place: `
    float on = step(0.,hit())*(missed() ? 0. : 1.); return facing(mix(hand()+vec3(.05,0.,.05), strikeAt().xyz+outward()*(hard() ? .1 : 0.), on), p.xy*mix(.6,1.25,on));`, look: `
    float on = step(0.,hit())*(missed() ? 0. : 1.), k = mix(1.0*pulse(uTime-${(BORN[0] + 0.02).toFixed(2)},.05) + 1.1*pulse(uTime-${(BORN[1] + 0.02).toFixed(2)},.05) + 2.*pulse(uTime-LAST-.02,.06), 3.*exp(-max(hit(),0.)*17.), on);
    return vec4(star(p.xy, .10+1.4*on, .8, vec3(.30,.55,1.))*k*.7 + streak(p.xy, vec3(.35,.6,1.))*k*.6, 1.);` },

  { name: 'Sparks', blend: 'add', mesh: shed(), place: `return sparkPlace(p, a, b, cc, 2.2);`, look: `return vec4(sparkLight(a, b, cc), 1.);` },

  // The air is parted by the edge: both sides are pushed off the cut, a wake closes behind it.
  { name: 'Air', blend: 'air', bend: .05, mesh: card(-1, -1, 1, 1, 2), place: `
    float k = uTime < bornAt(1.)-.05 ? 0. : uTime < LAST-.05 ? 1. : 2.; if (uTime < bornAt(0.)-.08 || (missed() && past(k) <= 0.)) ${HIDE}
    float s = step(0.,since(k)); return facing(hand()+vec3(min(gone(k),uReach+(hard() ? 0. : 1.)*s*1.2)*1.,0.,0.), p.xy*2.6);`, look: `
    float k = uTime < bornAt(1.)-.05 ? 0. : uTime < LAST-.05 ? 1. : 2., t = uTime-bornAt(k), R = sizeOf(k), fly = smoothstep(-.02,.05,t)*past(k)*(1.-smoothstep(0.,.10,since(k))), h = max(since(k),0.), big = k > 1.5 ? 1. : .5; vec2 q = p.xy*2.6, o = vec2(0.,0.);
    float arc = (q.x - .12 + q.y*q.y*.42/R), tall = 1.-smoothstep(R*.75,R*1.15,abs(q.y));
    o.x += fly*tall*big*(.13*arc/(abs(arc)+.10)*exp(-abs(arc)/.24) - .06*bell((arc+.45)/.30));
    o += airBoil(q*vec2(.7,2.2), uTime*5., .07)*fly*tall*big*smoothstep(.1,-.3,arc)*exp(arc*.9);
    if (since(k) > 0. && !missed()) o += airWave(q + vec2(hard() ? 0. : 1.2*(1.-exp(-h*30.)),0.), 2.1*ease(h/.6), .16+.25*h, .22*big*exp(-h*3.4)*(1.+.4*uPower));
    return vec4(o*(1.-smoothstep(.72,.98,length(p.xy))), 0., 1.);` },
]
