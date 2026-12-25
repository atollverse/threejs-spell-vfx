// What can be chosen for a spell. fits: which spells show it (by what they are, see KIND). Every choice goes into the link, so a cast can be shared.
import { CASTS } from './casts.js'
export const KIND = CASTS
const attack = (k) => k.does === 'attack', guard = (k) => k.does === 'guard'
// list: buttons. range: a slider. or: what it is unless chosen.
export const OPTIONS = [
  { key: 'arm', list: ['none', 'sword', 'staff', 'bow'], or: 'none', fits: () => true },
  { key: 'whom', list: ['self', 'friend', 'group'], or: 'self', fits: guard },
  { key: 'n', range: [1, 6], or: 1, fits: (k, o) => k.n > 1 && (attack(k) || o.whom === 'group') },
  { key: 'who', list: ['one', 'all', 'turn'], or: 'one', fits: (k, o) => attack(k) && o.n > 1 },
  { key: 'spread', list: ['none', 'around', 'chain'], or: 'none', fits: (k, o) => attack(k) && o.n > 1 },
  { key: 'radius', range: [1, 6, .5], or: 3, unit: ' m', fits: (k, o) => attack(k) && o.n > 1 && o.spread === 'around' },
  { key: 'jumps', range: [1, 5], or: 3, fits: (k, o) => attack(k) && o.n > 1 && o.spread === 'chain' },
  { key: 'approach', list: ['stand', 'step', 'dash', 'blink', 'behind'], or: 'stand', fits: attack },
  { key: 'power', list: ['light', 'normal', 'strong'], or: 'normal', fits: () => true },
  { key: 'casts', range: [1, 4], or: 1, fits: attack },
  { key: 'shots', range: [1, 9], or: 1, fits: (k) => k.shots > 1 },
  { key: 'form', list: ['line', 'crown', 'stream'], or: 'line', fits: (k, o) => k.shots > 1 && (o.shots > 1 || (o.who === 'all' && o.n > 1)) },
  { key: 'blow', list: ['stagger', 'back', 'up'], or: 'back', fits: attack },
  { key: 'reply', list: ['answer', 'take', 'block', 'dodge', 'mix'], or: 'take', fits: attack },
  { key: 'blows', range: [1, 8], or: 3, fits: guard },
  { key: 'holds', range: [1, 9], or: 9, fits: guard }
]
// Which page of the panel an option stands on.
export const PAGES = { cast: ['whom', 'arm', 'power', 'approach', 'casts', 'shots', 'form'], targets: ['n', 'who', 'reply'], impact: ['blow', 'spread', 'radius', 'jumps', 'blows', 'holds'] }
// What the sheet of the spell allows: a list of names, or the most of a number.
export const limit = (opt, k) => [opt.range[0], Math.min(opt.range[1], k[opt.key] ?? opt.range[1]), opt.range[2] ?? 1]
export const choices = (opt, k) => (k[opt.key] ? opt.list.filter((v) => k[opt.key].includes(v)) : opt.list)
const usual = (opt, k) => { if (opt.list) { const l = choices(opt, k); return l.includes('answer') ? 'answer' : l.includes(opt.or) ? opt.or : l[0] } const [a, b] = limit(opt, k); return Math.min(b, Math.max(a, opt.key === 'n' && guard(k) ? 4 : opt.or)) }
export const start = (k) => ({ ...Object.fromEntries(OPTIONS.map((o) => [o.key, k.does === 'guard' && ATTACK.has(o.key) ? o.or : usual(o, k)])), seed: 7 })
const ATTACK = new Set(['who', 'spread', 'radius', 'jumps', 'approach', 'casts', 'shots', 'form', 'blow', 'reply'])
// Only what this spell may do is taken over from a set of choices.
export const allowed = (o, k) => { const out = start(k); for (const opt of OPTIONS) { const v = o[opt.key]; if (v === undefined) continue; if (opt.list) { if (choices(opt, k).includes(v)) out[opt.key] = v } else if (Number.isFinite(+v)) { const [a, b] = limit(opt, k); out[opt.key] = Math.min(b, Math.max(a, +v)) } } if (o.seed !== undefined) out.seed = o.seed; return out }
export function read(q, k) {
  const o = allowed(Object.fromEntries(OPTIONS.map((x) => [x.key, q.get(x.key) ?? undefined])), k)
  if (Number.isFinite(+q.get('seed')) && q.get('seed')) o.seed = Math.abs(Math.round(+q.get('seed'))) % 10000
  return o
}
export function write(p, o, k) { const d = start(k); for (const opt of OPTIONS) if (opt.fits(k, o) && o[opt.key] !== d[opt.key]) p.set(opt.key, o[opt.key]); if (o.seed !== d.seed) p.set('seed', o.seed) }
// Casts worth seeing first, by the way a spell is acted out.
const READY = {
  slash: [['single', {}], ['fan', { shots: 5, form: 'line', n: 5, who: 'all' }], ['blast', { n: 5, spread: 'around', radius: 4, blow: 'up' }]],
  bolt: [['single', { arm: 'sword', approach: 'dash' }], ['crown', { arm: 'staff', shots: 7, form: 'crown', n: 3, who: 'turn', blow: 'back' }], ['fan', { shots: 5, form: 'line', n: 5, who: 'all', blow: 'back' }], ['bounce', { arm: 'bow', n: 5, spread: 'chain', jumps: 4 }]],
  king: [['single', {}], ['blast', { n: 6, spread: 'around', radius: 5, blow: 'up' }], ['three', { shots: 3, form: 'line', n: 3, who: 'all' }], ['everyone', { n: 6, who: 'all' }]],
  grasp: [['single', {}], ['everyone', { n: 4, who: 'all' }], ['blast', { n: 5, spread: 'around', radius: 4 }]],
  ray: [['clash', {}], ['bounce', { arm: 'staff', reply: 'take', n: 5, spread: 'chain', jumps: 4 }], ['everyone', { reply: 'take', n: 4, who: 'all' }]],
  shield: [['self', {}], ['friend', { whom: 'friend' }], ['group', { whom: 'group', n: 5, blows: 5 }], ['falls', { blows: 5, holds: 3 }]]
}
// Without those the spell may not do.
// A button goes by what it promises: one that needs several people, a spread or a group the spell has not is left out.
const can = (set, k) => OPTIONS.every((x) => !['whom', 'who', 'spread'].includes(x.key) || !(x.key in set) || choices(x, k).includes(set[x.key]))
export const ready = (k) => (READY[k.like] ?? [['single', {}]]).filter(([, set]) => can(set, k)).map(([id, set]) => [id, allowed(set, k)]).filter(([, o], i, all) => all.findIndex(([, x]) => JSON.stringify(x) === JSON.stringify(o)) === i)
export function surprise(k, r = Math.random) {
  const o = start(k), pick = (l) => l[Math.floor(r() * l.length)]
  for (const opt of OPTIONS) if (opt.fits(k, o)) { if (opt.list) o[opt.key] = pick(choices(opt, k)); else { const [a, b, s = 1] = limit(opt, k); o[opt.key] = a + s * Math.floor(r() * ((b - a) / s + 1)) } }
  if (o.casts > 2) o.casts = 2
  o.seed = Math.floor(r() * 10000); return o
}
