// What can be chosen for a spell. fits: which spells show it (by what they are, see KIND). Every choice goes into the link, so a cast can be shared.
export const KIND = { crescent: { id: 'slash', does: 'attack', shots: 5 }, sunblade: { id: 'bolt', does: 'attack', shots: 9 }, kingsblade: { id: 'king', does: 'attack', shots: 3 }, 'red-grasp': { id: 'grasp', does: 'attack', shots: 0 }, 'twin-rays': { id: 'ray', does: 'attack', shots: 0 }, 'rose-window': { id: 'shield', does: 'guard', shots: 0 } }
const attack = (k) => k.does === 'attack', guard = (k) => k.does === 'guard'
// list: buttons. range: a slider. or: what it is unless chosen.
export const OPTIONS = [
  { key: 'arm', list: ['none', 'sword', 'staff', 'bow'], or: 'none', fits: () => true },
  { key: 'whom', list: ['self', 'friend', 'group'], or: 'self', fits: guard },
  { key: 'n', range: [1, 6], or: 1, fits: (k, o) => attack(k) || o.whom === 'group' },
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
  { key: 'reply', list: ['take', 'block', 'dodge', 'mix'], or: 'take', fits: attack },
  { key: 'blows', range: [1, 8], or: 3, fits: guard },
  { key: 'holds', range: [1, 9], or: 9, fits: guard }
]
// Which page of the panel an option stands on.
export const PAGES = { cast: ['whom', 'arm', 'power', 'approach', 'casts', 'shots', 'form'], targets: ['n', 'who', 'reply'], impact: ['blow', 'spread', 'radius', 'jumps', 'blows', 'holds'] }
export const limit = (opt, k) => (opt.key === 'shots' ? [1, k.shots] : opt.key === 'casts' && k.id !== 'bolt' ? [1, 3] : opt.range)
// Twin Rays may be answered with another ray; Red Grasp goes round a shield.
export const choices = (opt, k) => (opt.key !== 'reply' ? opt.list : k.id === 'ray' ? ['answer', ...opt.list] : k.id === 'grasp' ? ['take', 'dodge', 'mix'] : opt.list)
export const start = (k) => ({ ...Object.fromEntries(OPTIONS.map((o) => [o.key, o.or])), seed: 7, ...(k.id === 'ray' ? { reply: 'answer' } : {}), ...(k.does === 'guard' ? { n: 4 } : {}) })
export function read(q, k) {
  const o = start(k)
  for (const opt of OPTIONS) { const v = q.get(opt.key); if (v === null) continue; if (opt.list) { if (choices(opt, k).includes(v)) o[opt.key] = v } else { const [a, b] = limit(opt, k); if (Number.isFinite(+v)) o[opt.key] = Math.min(b, Math.max(a, +v)) } }
  if (Number.isFinite(+q.get('seed')) && q.get('seed')) o.seed = Math.abs(Math.round(+q.get('seed'))) % 10000
  return o
}
export function write(p, o, k) { const d = start(k); for (const opt of OPTIONS) if (opt.fits(k, o) && o[opt.key] !== d[opt.key]) p.set(opt.key, o[opt.key]); if (o.seed !== d.seed) p.set('seed', o.seed) }
// Casts worth seeing first.
export const READY = {
  crescent: [['single', {}], ['fan', { shots: 5, form: 'line', n: 5, who: 'all' }], ['blast', { n: 5, spread: 'around', radius: 4, blow: 'up' }]],
  sunblade: [['single', { arm: 'sword', approach: 'dash' }], ['crown', { arm: 'staff', shots: 7, form: 'crown', n: 3, who: 'turn', blow: 'back' }], ['fan', { shots: 5, form: 'line', n: 5, who: 'all', blow: 'back' }], ['bounce', { arm: 'bow', n: 5, spread: 'chain', jumps: 4 }]],
  kingsblade: [['single', {}], ['blast', { n: 6, spread: 'around', radius: 5, blow: 'up' }], ['three', { shots: 3, form: 'line', n: 3, who: 'all' }]],
  'red-grasp': [['single', {}], ['everyone', { n: 4, who: 'all' }], ['blast', { n: 5, spread: 'around', radius: 4 }]],
  'twin-rays': [['clash', {}], ['bounce', { arm: 'staff', reply: 'take', n: 5, spread: 'chain', jumps: 4 }], ['everyone', { reply: 'take', n: 4, who: 'all' }]],
  'rose-window': [['self', {}], ['friend', { whom: 'friend' }], ['group', { whom: 'group', n: 5, blows: 5 }], ['falls', { whom: 'group', n: 4, blows: 5, holds: 3 }]]
}
export function surprise(k, r = Math.random) {
  const o = start(k), pick = (l) => l[Math.floor(r() * l.length)]
  for (const opt of OPTIONS) if (opt.fits(k, o)) { if (opt.list) o[opt.key] = pick(choices(opt, k)); else { const [a, b, s = 1] = limit(opt, k); o[opt.key] = a + s * Math.floor(r() * ((b - a) / s + 1)) } }
  if (o.casts > 2) o.casts = 2
  o.seed = Math.floor(r() * 10000); return o
}
