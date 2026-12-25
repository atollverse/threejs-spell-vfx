// What every spell's formulas may use. Written in a small part of GLSL, so that it is easy to carry to other engines:
// no matrices, no one-argument vectors such as vec3(0.), no globals other than #define, uTime, uEye and uPower (0 the normal spell, 1 its empowered version),
// uReach (metres from the hand to what is hit) uHit (0 a person, -1 a living one who moves by himself instead of leaning like the dummy, 1 a wall or the ground, 2 nothing: it reaches the end of its range),
// uDown (the way things fall) and uNormal (the way the struck surface faces). A spell flies along +x however it is aimed; those two say how it lies in the world.
// Noise after Nightglass Afterstrike (Kevin Ngo, MIT).
export const SHARED = `
vec4 strikeAt();   // every spell says where and when it strikes: x, y, z, seconds
vec3 drift(float t); // how far it is carried on t seconds after it struck or missed; nothing when it sticks
bool hard(){ return uHit > .5 && uHit < 1.5; }
bool missed(){ return uHit > 1.5; }
float size();      // how large the whole spell is; 1 = as written, everything grows around the hand
vec3 hand();       // where it is cast from; its y is its height over the floor
float above(vec3 p){ return hand().y/size() - dot(p - hand(), uDown); }
// A direction meant for a wall straight ahead (which faces -x), turned to the surface that is really struck.
vec3 onSurface(vec3 v){
  vec3 s = abs(uNormal.z) > .95 ? vec3(1.,0.,0.) : vec3(0.,0.,1.);
  s = normalize(s - uNormal*dot(s, uNormal));
  return -uNormal*v.x + cross(s, -uNormal)*v.y + s*v.z;
}
float sat(float x){ return clamp(x, 0., 1.); }
float inv(float a, float b, float x){ return 1. - smoothstep(a, b, x); }
float bell(float x){ return exp(-x*x); }
float ease(float x){ return 1. - pow(1. - sat(x), 3.); }
float pulse(float t, float w){ return exp(-(t*t)/(w*w)); }
float hash(vec2 p){
  uvec2 k = uvec2(ivec2(floor(p * 4096.0)));
  uint h = k.x * 0xf2b31569u + k.y * 0x83d7b945u + 0x8fa37421u;
  h = (h ^ (h >> 13u)) * 0xd4c1a2c7u;
  h = (h ^ (h >> 17u)) * 0x97eb652du;
  return float((h ^ (h >> 16u)) & 0xffffffu) / 16777216.0;
}
float noise2(vec2 p){
  vec2 i = floor(p), f = smoothstep(vec2(0.,0.), vec2(1.,1.), fract(p));
  float a = mix(hash(i), hash(i + vec2(1.,0.)), f.x), b = mix(hash(i + vec2(0.,1.)), hash(i + vec2(1.,1.)), f.x);
  return mix(a, b, f.y);
}
vec2 twist(vec2 p){ return vec2(1.62*p.x - 1.24*p.y, 1.24*p.x + 1.62*p.y); }
float digit(vec2 p, float n){      // seven bars; p: 0..1 across, 0..2 up
  float h = step(abs(p.x-.5), .42), up = step(abs(p.y-1.5), .42), low = step(abs(p.y-.5), .42), l = step(abs(p.x-.1), .11), r = step(abs(p.x-.9), .11), e = 0.;
  bool n1 = n == 1., n2 = n == 2., n4 = n == 4., n7 = n == 7., n0 = n == 0.;
  if (!n1 && !n4) e += h*step(abs(p.y-1.9), .11);
  if (!n0 && !n1 && !n7) e += h*step(abs(p.y-1.), .11);
  if (!n1 && !n4 && !n7) e += h*step(abs(p.y-.1), .11);
  if (n != 5. && n != 6.) e += r*up;
  if (!n2) e += r*low;
  if (!n1 && !n2 && !n7 && n != 3.) e += l*up;
  if (n0 || n2 || n == 6. || n == 8.) e += l*low;
  return min(e, 1.); }
float fbm(vec2 p){
  float v = 0.52 * noise2(p);
  p = twist(p) + 15.4; v += 0.26 * noise2(p);
  p = twist(p) + 19.3; v += 0.14 * noise2(p);
  return v + 0.08 * noise2(twist(p) + 75.4);
}
// The room's tiles, and the measure on them: only plain white numbers, metres from the hand, so nothing in it can be taken for the spell.
float tile(vec2 p){ vec2 c = floor(p), f = fract(p); float seam = min(min(f.x,1.-f.x),min(f.y,1.-f.y)), odd = c.x+c.y;
  return mix(.030, .060, odd - 2.*floor(odd*.5)) * (.86+.28*fbm(p*3.)) * mix(.55,1.,smoothstep(.0,.025,seam)); }
vec3 ruled(vec3 q, float hand){
  bool wall = q.z < -2.5;
  float d = q.x - hand, m = floor(d+.5), off = d - m, on = 0., tens = floor(m/10.), s = wall ? .085 : .125;
  vec2 c = wall ? vec2(off+.05, q.y-.24) : vec2(q.z-.40, off+.12);      // upright on the wall; on the floor it reads from behind the caster
  if (tens > 0.) { on = digit(c/s, tens)*step(0., c.x)*step(c.x, s); c.x -= s*1.45; }
  if (m > -.5) on = max(on, digit(c/s, m - 10.*tens)*step(0., c.x)*step(c.x, s));
  float ground = tile((wall ? q.xy : q.xz)*3.2)*(wall ? 1.21 : 1.20);
  return mix(vec3(ground,ground,ground), vec3(.34,.34,.34), clamp(on, 0., 1.)); }
float ridges(vec2 p){ return 1. - abs(fbm(p) * 2. - 1.); }
// Cooling metal: white, pale gold, orange, dark red.
vec3 cooling(float k){ return mix(mix(vec3(1.,.90,.72), vec3(1.,.62,.24), smoothstep(.0,.35,k)), vec3(.9,.16,.02), smoothstep(.35,1.,k)); }
// A card that always faces the eye, and one that turns around the flight axis (x) to face it.
vec3 facing(vec3 c, vec2 q){ vec3 f = normalize(uEye - c), r = normalize(cross(vec3(0.,1.,0.), f)); return c + r*q.x + cross(f, r)*q.y; }
vec3 along(vec3 c, vec2 q){ return c + vec3(q.x,0.,0.) + normalize(cross(uEye - c - vec3(q.x,0.,0.), vec3(1.,0.,0.)))*q.y; }
// Air every spell can use. Each gives metres by which the picture behind is moved; q: metres from the middle on a card that faces the eye. Add them up and hand them out in a layer with blend 'air'.
// Dragged towards the middle and round it, like light round something very heavy: strongest at R, still felt at 3 R. round1: metres it is turned at R, in1: metres it is pulled.
vec2 airPull(vec2 q, float R, float in1, float round1){ float r = length(q) + .0001, k = smoothstep(0.,R*.6,r)*R*R/(r*r+.35*R*R)*1.35; vec2 e = q/r; return (e*in1 + vec2(-e.y,e.x)*round1)*k; }
// One wall of pressure that has run out to R and is w thick: pressed at its front, sucked back behind it.
vec2 airWave(vec2 q, float R, float w, float high){ float r = length(q) + .0001, x = (r-R)/w; return q/r*high*(bell(x) - .55*bell(x*.7+1.5)); }
// Hot or troubled air: slow boiling, small.
vec2 airBoil(vec2 q, float t, float high){ return (vec2(fbm(q*.9+vec2(20.,40.-t)), fbm(q*.9+vec2(60.,30.-t*1.2))) - .47)*2.*high; }
// The air torn open along a ragged line: starts at x 0, long1 metres along x. Gives how far q is from the line (y, with its side) and how wide it gapes there; width 0 = no tear here.
vec2 airTear(vec2 q, float long1, float gape, float seed){
  float u = q.x/long1; if (u <= 0. || u >= 1. || gape <= 0.) return vec2(9.,0.);
  float at = (noise2(vec2(q.x*.8+seed*7.+20., seed))-.5)*.34*long1*.45 + (noise2(vec2(q.x*3.1+seed*5.+40., seed+3.))-.5)*.10*long1*.45;
  return vec2(q.y - at*smoothstep(0.,.25,u), gape*pow(sin(u*3.14159),.6)*(.55+.9*noise2(vec2(q.x*2.3+20.,seed+9.)))); }
// What a tear does to the picture: both lips are pushed aside, most at the edge.
float airLips(vec2 tear, float reach1){ return tear.y <= 0. ? 0. : (tear.x < 0. ? -1. : 1.)*tear.y*1.6*exp(-max(abs(tear.x)-tear.y,0.)/reach1); }
// A spell that is broken off: k film seconds since (0 = whole). Its pieces fly apart and sink; its light snaps bright, then is eaten away from everywhere at once.
vec3 shatter(vec3 w, float k){ if (k <= 0. || w.y < -20.) return w;
  vec3 way = vec3(sin(w.y*5.+w.z*3.), .5*sin(w.x*4.+w.z*6.), sin(w.x*3.+w.y*4.+2.)); return w + way*(1.-exp(-k*3.2))*.22 - vec3(0.,.5*k*k,0.); }
vec4 dissolve(vec4 c, vec3 w, float k, float air){ if (k == 0.) return c; float u = abs(k)/.90;
  if (k < 0.) { float keep = air > .5 ? 1.-sat(u) : smoothstep(u-.10,u+.10, fbm(w.xy*3.+w.z*2.+30.)*.9+.18); return vec4(c.xyz*keep, air > .5 ? c.w : c.w*keep); }
  if (air > .5) return vec4(c.xy*(1.-sat(u*1.6))*(1.+1.5*sat(k*12.)), c.zw);
  float n = fbm(w.xy*5.5+w.z*3.1+30.)*.75 + noise2(w.xy*19.+w.z*11.+70.)*.35, edge = mix(.30,1.02,sqrt(u)), left = smoothstep(edge-.05,edge+.05,n), hot = left*(1.-smoothstep(edge+.05,edge+.16,n));
  if (left <= 0.) return vec4(0.,0.,0.,0.);                    // not times 0: a broken number in the light would live on as a bright speck
  return vec4(c.xyz*(1.+2.2*exp(-k*16.)+2.5*hot), c.w)*left; }
// A flash with spikes.
vec3 star(vec2 q, float angle, float spike, vec3 hue){
  vec2 p = vec2(cos(angle)*q.x - sin(angle)*q.y, sin(angle)*q.x + cos(angle)*q.y);
  float d = length(p), f = .33*exp(-5.5*d) + 1.44*exp(-18.*d) + 7.*exp(-83.*d);
  f += spike*(exp(-abs(p.y)*246. - 5.*abs(p.x))*1.64 + .53*exp(-abs(.40*p.x+.92*p.y)*211. - 10.*abs(.92*p.x-.40*p.y)) + .39*exp(-abs(.88*p.y-.47*p.x)*190. - 9.*abs(.88*p.x+.47*p.y)));
  return (hue + .11*f)*f*inv(.64, 1., d);
}
// The long flat streak a bright light leaves across a wide lens. q as for star().
vec3 streak(vec2 q, vec3 hue){ return hue*(exp(-abs(q.y)*70. - 2.6*abs(q.x))*.55 + exp(-abs(q.y)*260. - 1.5*abs(q.x))*1.5)*inv(.55,1.,abs(q.x)); }
// Sparks. p: where it is born; a: corner x, y, birth time, size; b: velocity, life; c: gravity, drag, heat (0 white - 1 red), strength (below 0: only when empowered).
// Tens in the strength say when it shows: 10 place and birth count from the strike, 20 the same but only on a person, 30 only on a wall, 40 only if born before the strike,
// 50 as 10 but thrown off the surface.
bool sparkOff(vec4 a, vec4 c){ float k = floor(abs(c.w)*.1); return (c.w < 0. && uPower < .5) || (k > 1.5 && k < 2.5 && uHit > .5) || (k > 2.5 && k < 3.5 && !hard()) || (k > 4.5 && missed()) || (k > 3.5 && k < 4.5 && a.z > strikeAt().w); }
float sparkBorn(vec4 a, vec4 c){ float k = floor(abs(c.w)*.1); return (k > .5 && k < 3.5) || k > 4.5 ? a.z + strikeAt().w : a.z; }
vec3 sparkPlace(vec3 p, vec4 a, vec4 b, vec4 c, float stretch){
  float t = uTime - sparkBorn(a, c), age = t/b.w, k = floor(abs(c.w)*.1);
  if (t < 0. || age >= 1. || sparkOff(a, c)) return p;
  vec3 go = b.xyz;
  if (k > 4.5) { p = onSurface(p); go = onSurface(go); }
  if ((k > .5 && k < 3.5) || k > 4.5) p += strikeAt().xyz + drift(a.z);
  float slow = exp(-c.y*t), d = c.y > .001 ? (1. - slow)/c.y : t;
  vec3 at = p + go*d + uDown*(.5*c.x*t*t), v = go*slow + uDown*(c.x*t);
  if (above(at) < .01) { at -= uDown*(.01 - above(at)); v -= uDown*dot(v, uDown); }
  vec3 dir = normalize(v + vec3(0.,.0001,0.)), side = normalize(cross(uEye - at, dir));
  return at + (side*a.x + dir*a.y*(1. + min(24., length(v)*stretch)*inv(.08,.8,age)))*a.w;
}
vec3 sparkLight(vec4 a, vec4 b, vec4 c){
  float t = uTime - sparkBorn(a, c), age = t/b.w;
  if (t < 0. || age >= 1. || sparkOff(a, c)) return vec3(0.,0.,0.);
  float fade = inv(.58,1.,age)*smoothstep(0.,.009,t)*(.78 + .32*sin(t*33. + a.z*4500.));
  return cooling(sat(c.z + .55*age*age))*(abs(c.w) - 10.*floor(abs(c.w)*.1))*fade*inv(0.,.97,abs(a.x))*inv(.25,1.,abs(a.y))*2.63;
}
// The straw dummy after a hit. state: how far it leans (radians), burning (0-1), frozen (0-1) or charred (0 to -1), and where its foot stands (x).
vec3 lean(vec3 q, float angle, float x){ float c = cos(angle), s = sin(angle); q.x -= x; return vec3(c*q.x + s*q.y + x, c*q.y - s*q.x, q.z); }
vec3 suffer(vec3 skin, vec3 q, vec4 state){
  float n = fbm(vec2(q.x*9.+q.z*11., q.y*10.)+30.), char1 = sat((-state.z*1.5 - n)*4.), ice = smoothstep(0.,.25, state.z*2.4 - q.y*.6 - n*.7);
  skin = mix(skin, vec3(.012,.010,.009), .92*char1);
  return mix(skin, vec3(.42,.60,.74)*(.65+.7*n), .85*ice); }
vec3 embers(vec3 q, vec4 state){
  float n = fbm(vec2(q.x*9.+q.z*11., q.y*10.)+30.), edge = -state.z*1.5 - n, vein = fbm(vec2(q.x*30.+q.z*34., q.y*26.)+vec2(0.,-uTime*.25));
  return vec3(1.,.26,.04)*(exp(-abs(edge-.03)*30.)*2.2 + sat(edge*4.)*smoothstep(.60,.80,vein)*2.6)*state.y; }
`
// Where it is filmed from: side on and over the caster's shoulder, near and far. fov: upright, degrees.
export const CAMERAS = { side: { at: [0.35, 1.45, 9.6], to: [0.35, 1.45, 0], fov: 21.2 }, game: { at: [-6.3, 2.35, 1.9], to: [1.4, 1.35, -0.1], fov: 36 }, far: { at: [-6.3, 2.35, 1.5], to: [8, 1.05, -0.1], fov: 30 }, giant: { at: [-9.6, 3.6, 4.4], to: [5.5, 1.0, -0.5], fov: 34 },
  // For a spell that wrecks a whole place: behind and below the caster who hangs in the air, and across the square.
  melee: { at: [-0.9, 1.55, 4.6], to: [-0.45, 1.1, 0], fov: 36 },
  guard: { at: [-3.6, 2.0, 5.6], to: [0.35, 1.05, 0], fov: 42 }, great: { at: [-9.6, 2.0, 5.2], to: [9, 5.0, -0.6], fov: 50 }, square: { at: [10, 3.2, 27], to: [10.5, 5.2, 0], fov: 40 },
  // For a spell that takes the whole sky: from far behind him, low, half of the picture is sky.
  storm: { at: [-19, 1.9, 12], to: [12, 14.5, -1], fov: 64 } }

// What a spell is tried on, standing with its front at x: a straw training dummy as tall as a person (1.8 m), a wall, or nothing (shields, auras).
// Each part: shape (beam lies across the flight), centre, full size (metres; y up), what it is made of.
// A plain grey figure in the place of who casts it, arms spread: only there to show where he hangs and how large the spell is.
const CASTER = [['ball', [-0.35, 1.68, 0], [0.19, 0.25, 0.17], 'figure'], ['ball', [-0.35, 1.27, 0], [0.24, 0.58, 0.40], 'figure'], ['ball', [-0.35, 0.96, 0], [0.22, 0.30, 0.33], 'figure'],
  ...[1, -1].flatMap((k) => [['ball', [-0.33, 0.66, 0.10 * k], [0.17, 0.58, 0.17], 'figure'], ['ball', [-0.40 - 0.05 * k, 0.24, 0.10 * k], [0.12, 0.54, 0.12], 'figure'], ['ball', [-0.24, 1.43, 0.30 * k], [0.30, 0.13, 0.32], 'figure'], ['ball', [-0.05, 1.52, 0.42 * k], [0.34, 0.10, 0.12], 'figure']])]
const COLUMN = (h = 5) => [['tube', [0, h / 2, 0], [0.8, h, 0.8], 'marble'], ['box', [0, 0.2, 0], [1.25, 0.4, 1.25], 'marble'], ...(h > 4.5 ? [['box', [0, h, 0], [1.2, 0.35, 1.2], 'marble']] : [])]
// The square: columns of a known height round a wide open middle, and a low wall far back.
export const SQUARE = [[2, -9, 5], [7, -11, 3.4], [21, -10, 5], [26, -7, 2.2], [27, 6, 5], [5, -14, 5], [30, 12, 3], [-3, -10, 2.6], [36, -9, 5], [44, 9, 5]].map(([x, z, h]) => ({ kind: 'column', x, z, h }))
export function stand(target) {
  const parts = target.kind === 'caster' ? CASTER : target.kind === 'column' ? COLUMN(target.h) : target.kind === 'mirror' ? [['ball', [0, 0.36, target.z ?? 1.15], [0.72, 0.72, 0.72], 'mirror']] : target.kind === 'wall' ? [['box', [0.3, 1.75, 1], [0.6, 3.5, 8], 'stone']] : [
    ['tube', [0.13, 0.03, 0], [0.46, 0.06, 0.46], 'wood'], ['tube', [0.13, 0.75, 0], [0.08, 1.5, 0.08], 'wood'], ['beam', [0.13, 1.39, 0], [0.06, 0.06, 1.06], 'wood'],
    ['cone', [0.13, 0.86, 0], [0.42, 0.34, 0.46], 'straw'], ['ball', [0.13, 1.20, 0], [0.26, 0.64, 0.42], 'straw'], ['tube', [0.13, 0.97, 0], [0.225, 0.045, 0.35], 'rope'], ['tube', [0.13, 1.36, 0], [0.24, 0.04, 0.38], 'rope'],
    ...[1, -1].flatMap((k) => [['beam', [0.13, 1.39, 0.31 * k], [0.14, 0.14, 0.26], 'straw'], ['beam', [0.13, 1.39, 0.40 * k], [0.15, 0.15, 0.035], 'rope']]),
    ['ball', [0.13, 1.63, 0], [0.21, 0.27, 0.21], 'sack'], ['tube', [0.13, 1.515, 0], [0.13, 0.04, 0.13], 'rope'], ['tube', [0.13, 1.725, 0], [0.42, 0.018, 0.42], 'felt'], ['ball', [0.13, 1.74, 0], [0.225, 0.20, 0.225], 'felt']]
  return parts.map(([shape, c, size, skin]) => ({ shape, at: [target.x + c[0], c[1], c[2] + (target.kind === 'mirror' ? 0 : target.z ?? 0)], size, skin, ...(target.kind === 'caster' ? { rides: true } : ['mirror', 'wall', 'column'].includes(target.kind) ? {} : { foot: target.x + 0.13, side: target.z ?? 0 }) }))
}
// What a hit does to the dummy, so the hurt can be judged and not only the light. A spell names it in reacts.person:
//   stuck: a part of the spell stays in it and moves with it; push: thrown back, then it springs up; burn: catches fire, chars, goes out; freeze: ice climbs it, holds it stiff, thaws;
//   lift: carried into the air and slammed down, metres; the spell writes its own sum (sums: [{ lift }, { lift }], plain and empowered).
// T: film seconds after the hit, A: strength 0-1.
export const HURT = { push: 'A*1.15*exp(-1.3*T)*sin(4.2*T)', burn: 'saturate(T/.6)*(1 - saturate((T - 1.9)/1.3))', char: 'saturate(T/1.5)*.8', freeze: 'saturate(T/.5)*(1 - saturate((T - 2.1)/1.1))' }
export function hurt(spell, power, only) {
  const { power: more, ...r } = spell.reacts?.person ?? {}, now = power ? { ...r, ...more } : r
  return { sums: { ...HURT, ...spell.sums?.[power ? 1 : 0] }, does: only ? only.split(',') : now.does ?? ['push'], strength: now.strength ?? .5 }
}
// In every room two mirror balls, by the hand and by what is struck: they show how its light falls and is thrown back.
// Two would melt into one at arm's length.
export const mirrors = (hand, reach) => [stand({ kind: 'mirror', x: hand + 0.25 }), ...(reach < 2 ? [] : [stand({ kind: 'mirror', x: hand + reach - 0.45 })])].flat()
// The numbers on the floor and low on the back wall, from the hand to a little past what is struck.
export const ruler = (hand, reach) => [[0.012, 0.006, 0.51, 0.42], [0.33, 0.33, -2.995, 0]].map(([, y, z, deep]) => ({ shape: 'box', skin: 'ruler', at: [hand + (reach + 1.5) / 2 - 0.1, y, z], size: [reach + 1.7, deep ? 0.012 : 0.42, deep || 0.012] }))
export const skins = (spell) => ({ ...SKINS, ruler: `ruled(q, ${((spell.origin ?? [0])[0]).toFixed(3)})` })
// Colour of each stuff, from a point in metres. Muted straw, so it is not taken for the light of a spell.
export const SKINS = {
  mirror: 'vec3(1.,1.,1.)',
  stone: 'vec3(.085,.085,.086)*(.8+.4*fbm(vec2(q.x*.4+q.z, q.y)*6.+20.))',
  straw: 'vec3(.30,.205,.075)*(.35+1.05*noise2(q.xz*130.+q.y*2.+90.))*(.7+.6*noise2(q.xz*34.+50.))',
  rope: 'vec3(.17,.105,.05)*(.55+.45*sin((q.y+q.z+q.x)*260.))',
  wood: 'vec3(.095,.055,.03)*(.6+.7*noise2(q.xz*70.+q.y*1.5+40.))',
  figure: 'vec3(.055,.058,.066)*(.8+.3*fbm(q.xy*30.+40.))',
  marble: 'vec3(.15,.143,.13)*(.55+.8*fbm(vec2(q.x+q.z, q.y*.35)*5.+20.))*(.85+.15*sin(atan(q.z-floor(q.z),q.x-floor(q.x))*24.))',
  felt: 'vec3(.055,.040,.030)*(.75+.5*noise2(q.xz*60.+q.y*40.+40.))',
  sack: 'vec3(.24,.185,.11)*(.75+.12*sin(q.y*620.)+.12*sin((q.z+q.x)*620.)+.3*(noise2(vec2(q.z,q.y)*14.+30.)-.5))',
}
export function random(seed) {
  let s = seed | 0
  return () => ((s = (Math.imul(1664525, s) + 1013904223) >>> 0), s / 4294967296)
}
// Meshes: position (3 numbers a point) and data (12 numbers a point: a, b, c), triangles in index.
export const mesh = () => ({ position: [], data: [], index: [] })
export function put(m, p, d = []) {
  m.position.push(...p), m.data.push(...d, ...Array(12 - d.length).fill(0))
  return m.position.length / 3 - 1
}
export function card(x0, y0, x1, y1, nx = 1) {
  const m = mesh()
  for (let i = 0; i <= nx; i++) for (const y of [y0, y1]) put(m, [x0 + ((x1 - x0) * i) / nx, y, 0])
  for (let i = 0; i < nx; i++) m.index.push(2 * i, 2 * i + 2, 2 * i + 3, 2 * i, 2 * i + 3, 2 * i + 1)
  return m
}
export function copies(m, n) {                  // n times the same mesh, its number in the first value of c
  const out = mesh()
  for (let k = 0; k < n; k++) {
    out.index.push(...m.index.map((i) => i + (k * m.position.length) / 3))
    out.position.push(...m.position)
    m.data.forEach((v, i) => out.data.push(i % 12 === 8 ? k : v))
  }
  return out
}
// Broken pieces: rough lumps. a: corner, birth after the strike; b: velocity, life; c: spin axis times speed, size.
export function lumps(list, r) {
  const m = mesh(), corners = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]]
  for (const s of list) {
    const n = corners.map((c) => put(m, s.at, [...c.map((x) => x * (0.45 + 0.75 * r()) + 0.35 * (r() - 0.5)), s.born, ...s.velocity, s.life, ...s.spin, s.size]))
    for (const [i, j, k] of [[0, 2, 4], [2, 1, 4], [1, 3, 4], [3, 0, 4], [2, 0, 5], [1, 2, 5], [3, 1, 5], [0, 3, 5]]) m.index.push(n[i], n[j], n[k])
  }
  return m
}
export function sparks(list) {
  const m = mesh()
  for (const s of list) {
    const n = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, y]) => put(m, s.at, [x, y, s.born, s.size, ...s.velocity, s.life, s.gravity, s.drag, s.heat, s.strength]))
    m.index.push(n[0], n[1], n[2], n[0], n[2], n[3])
  }
  return m
}
