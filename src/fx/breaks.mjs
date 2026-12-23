// What happens to a spell when its caster is struck or shoved while he performs it. Every spell says it itself, in `interrupt`:
//   { can: false, why: 'finisher' }                                  nothing stops it: he is struck and it goes on
//   { can: true, breaks: [{ from, to, how, ... }] }                  film seconds; `to` may be a sum with R, the distance in metres. Outside these windows it goes on by itself
//     how 'fade'     its light snaps, tears to pieces and is gone; nothing is struck
//     how 'runaway'  he loses hold of it: it rushes ahead to second `at`, where it goes off too soon; backlash: how hard that hits himself
// Whether a blow does interrupt (how strong, what it costs) is for your game to decide.
// Both are sums over T (film seconds), C (the second it was cut) and R, so the picture, the lamp and the dummy all read the same clock.
export const NEVER = 1000, BREAK = 0.9, RUSH = 0.55
const at = (x) => `${typeof x === 'number' ? x.toFixed(4) : `(${x})`}`
// A guard spell waits for a blow instead: `guard` = { blow: the second its own film shows the blow, ready: from here on it is whole and waits, gone: it starts to dissolve, close: here it may fold (later than its end when it dissolves by itself) }.
// Two more letters: B the second the blow really comes, K how it ends: 1 held, 2 broken; a guard never strikes back. A blow before it is whole always breaks it.
export const HOW = { held: 1, broken: 2, late: 2 }
function guarded({ blow, ready, close }) {
  const past = 'saturate((T-B)*10000.0)', since = 'max(T-B,0.0)', after = `(${at(blow)}+${since})`, k2 = 'saturate(K-1.0)', k1 = `(saturate(K)-${k2})`
  const bust = `saturate(saturate((${at(blow)}-B)*10000.0-1.0)+${k2})`, drop = 'saturate((T-C)*10000.0)'
  const wait = `(min(T,${at(ready)})+0.05*sin(2.2*max(T-${at(ready)},0.0)))`
  return { clock: `((1.0-${past})*${wait}+${past}*(${bust}*(min(B,${at(blow)})+0.1*(1.0-exp(-4.0*${since})))+(1.0-${bust})*(${k1}*min(${after},${at(close)})+(1.0-${k1})*${after})))`,
    broken: `(${past}*(${bust}*${since}-(1.0-${bust})*${k1}*max(${after}-${at(close)},0.0))-(1.0-${past})*${drop}*(T-C))` }     // less than 0: it folds away in peace
}
// What says when a point falls apart: where it is; for a layer that already hands all three data sets to its look (sparks), where it was born.
export const crumbles = (look) => (['a', 'b', 'cc'].every((k) => new RegExp(`\\b${k}\\b`).test(look)) ? 'p*3.' : 'world')
export function clocks(spell) {
  if (spell.guard) return guarded(spell.guard)
  const breaks = spell.interrupt?.can ? spell.interrupt.breaks : []
  if (!breaks.length) return null
  const past = 'saturate((T-C)*10000.0)', inside = (b) => `saturate((C-${at(b.from)})*10000.0+1.0)*saturate((${at(b.to)}-C)*10000.0)`
  const jump = (b) => b.how === 'runaway' ? `(C+(${at(b.at)}-C)*pow(saturate((T-C)/${RUSH.toFixed(2)}),1.5)+max(T-C-${RUSH.toFixed(2)},0.0)-T)` : '(C+0.25*(1.0-exp(-4.0*max(T-C,0.0)))-T)'
  const fades = breaks.filter((b) => b.how === 'fade')
  return { clock: `(T+${past}*(${breaks.map((b) => `${inside(b)}*${jump(b)}`).join('+')}))`, broken: fades.length ? `(${past}*(${fades.map(inside).join('+')})*(T-C))` : '0.0' }
}
const WORDS = 'const {pow,exp,sin,min,max}=Math,saturate=(x)=>Math.min(1,Math.max(0,x));'
export const value = (text, T, C, R, B = 1000, K = 0) => new Function('T', 'C', 'R', 'B', 'K', WORDS + 'return ' + text)(T, C, R, B, K)
// The moments the films cut each spell at: the middle of every window, for the scene's own distance.
export const cuts = (spell, reach) => (spell.interrupt?.can ? spell.interrupt.breaks : []).map((b) => ({ how: b.how, cut: +((b.show ?? (b.from + value(at(b.to), 0, 0, reach)) / 2)).toFixed(3) }))

// The pieces it breaks into, and the jolt in the air. A spell that can fade says where its body is and what colour its pieces are: interrupt.pieces = { at: GLSL point for r (three chances 0-1), tint, size, speed, count }.
export function pieces(spell, { random, mesh, put, card }) {
  const s = spell.interrupt?.pieces
  if (!s || !clocks(spell)) return []
  const r = random(83), m = mesh(), { count = 220, size = 0.05, speed = 1.6 } = s
  for (let i = 0; i < count; i++) {
    const c = [r(), r(), r()], z = 2 * r() - 1, w = r() * 6.28318, k = Math.sqrt(1 - z * z), fast = speed * (0.7 + 2.6 * r() ** 1.6), big = size * (0.35 + 2.1 * r() ** 3)
    const way = [k * Math.cos(w) * fast, (z * 0.8 + 0.35) * fast, k * Math.sin(w) * fast, 0.62 + 0.5 * r()], first = m.position.length / 3
    // A splinter: long, thin, pointed at both ends; cc.x tells how near a rim it is.
    const thin = 0.10 + 0.16 * r(), bent = 0.5 * (r() - 0.5)
    for (const [x, y, rim] of [[-1.5, 0, 1], [bent, thin, 1], [bent, 0, 0], [bent, -thin * 0.7, 1], [1.5 + r(), 0, 1]]) put(m, c, [x * big, y * big, 18 * (c[0] - 0.5), c[1] * 6.28, ...way, rim])
    m.index.push(first, first + 1, first + 2, first, first + 2, first + 3, first + 4, first + 2, first + 1, first + 4, first + 3, first + 2)
  }
  const extra = `vec3 piece(vec3 r){ return ${s.at}; }\n`, tint = `vec3(${s.tint.map((x) => x.toFixed(3))})`
  return [{ name: 'Pieces', blend: 'over', snap: true, mesh: m, extra, place: `
    float t = uBroken; if (t <= 0. || t > b.w) return vec3(0.,-90.,0.);
    float go = (1.-exp(-3.2*t))/3.2, turn = a.w + a.z*t, s1 = 1.-smoothstep(.55,1.,t/b.w); vec3 c = piece(p) + b.xyz*go - vec3(0.,1.9*t*t,0.); c.y = max(c.y, .03);
    vec3 u = vec3(cos(turn), sin(turn*1.3)*.6, sin(turn)), v = normalize(cross(u, vec3(sin(a.w),.7,cos(a.w)))); return c + (normalize(u)*a.x + v*a.y)*s1;`, look: `
    float t = uBroken, glint = pow(.5+.5*sin(a.w*3. + a.z*t*2.), 6.), heat = exp(-t*3.4); vec3 c = ${tint};
    float rim = smoothstep(.45,1.,cc.x);
    return vec4(c*c*(.03 + .25*heat + .9*glint*heat) + c*rim*(.12 + 2.6*heat) + (c*.6+.4)*2.2*exp(-t*14.), 1.);` },
  { name: 'Jolt', blend: 'air', bend: 0.05, snap: true, mesh: card(-1, -1, 1, 1, 2), extra, place: `if (uBroken <= 0. || uBroken > .8) return vec3(0.,-90.,0.); return facing(piece(vec3(.5,.5,.5)), p.xy*${(speed * 1.5).toFixed(2)});`, look: `
    float t = uBroken, S = ${(speed * 1.5).toFixed(2)}; vec2 q = p.xy*S; if (t <= 0. || t > .8) return vec4(0.,0.,0.,0.);
    return vec4((airWave(q, S*.9*ease(t/.7), S*(.07+.10*t), S*.055*exp(-t*3.)) - q*.30*exp(-t*20.)*exp(-dot(q,q)*3./(S*S)))*(1.-smoothstep(.75,.98,length(p.xy))), 0., 1.);` }]
}
