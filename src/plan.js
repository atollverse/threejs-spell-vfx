// The plan of a cast: who is aimed at, how many shots leave the hand and from where, and how far the harm spreads.
// Numbers only, no pictures: the same plan serves this page, a game of yours or a server. Places are [x, y, z] in metres, y up.
export const flat = (a, b) => Math.hypot(a[0] - b[0], a[2] - b[2])
export function dice(seed) { let s = (seed * 2654435761) >>> 0 || 1; return () => { s = (s + 0x6D2B79F5) >>> 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 } }

// Where n people stand: the first in front in the middle, the others beside and behind him, never closer than arm's length.
export function crowd(n, middle, seed = 1, gap = 1.45) {
  const r = dice(seed), out = []
  for (let i = 0; i < n; i++) { const side = i === 0 ? 0 : (i % 2 ? -1 : 1) * Math.ceil(i / 2), row = Math.abs(side); out.push([middle[0] + row * .62 + (i ? (r() - .5) * .5 : 0), 0, middle[2] + side * gap + (i ? (r() - .5) * .35 : 0)]) }
  return out
}

// Where the shots of one cast wait before they fly, and how long after the first each one leaves.
// line: side by side, together. crown: in a half ring over the head, one after another. stream: all from the hand, one after another.
export function formation(form, n, hand, yaw = 0) {
  const c = Math.cos(yaw), s = Math.sin(yaw), at = (ahead, up, side) => [hand[0] + c * ahead + s * side, hand[1] + up, hand[2] - s * ahead + c * side]
  return Array.from({ length: n }, (_, i) => {
    if (n === 1) return { at: at(0, 0, 0), wait: 0 }
    const k = i - (n - 1) / 2
    if (form === 'crown') { const a = Math.PI * (i + .5) / n; return { at: at(-.35, .25 + 1.15 * Math.sin(a), -1.25 * Math.cos(a)), wait: i * .13 } }
    if (form === 'stream') return { at: at(0, 0, 0), wait: i * .30 }
    return { at: at(-.10 * Math.abs(k), .10 * (n - 1) / 2 - .05 * k * k, k * Math.min(.55, 3.2 / n)), wait: Math.abs(k) * .025 }
  })
}

// Who gets each shot. one: the first person gets all. all: everybody gets at least one. turn: the next shot goes to the next person.
export function aims(who, people, casts, shots) {
  let next = 0
  return Array.from({ length: casts }, () => (who === 'all' ? Array.from({ length: Math.max(shots, people) }, (_, i) => i % people) : Array.from({ length: shots }, () => (who === 'turn' ? next++ % people : 0))))
}

// Harm that spreads round the place of a blow: everybody within the radius, and when the wave reaches him.
export const around = (at, people, radius, speed = 9) => people.map((p, i) => ({ i, far: flat(at, p) })).filter((h) => h.far <= radius).map((h) => ({ ...h, after: h.far / speed }))

// Harm that jumps: from the first to the nearest one not yet struck, and so on.
export function chain(first, people, jumps, range = 6) {
  const done = [first]
  while (done.length <= jumps) { const here = people[done.at(-1)]; let best = -1, far = range; people.forEach((p, i) => { const d = flat(here, p); if (!done.includes(i) && d < far) { far = d; best = i } }); if (best < 0) break; done.push(best) }
  return done
}

// One shield for several people: where it stands and how large it must be. from: where the attack comes from. wide: width of the shield at size 1.
export function cover(people, from, wide = 1.7, ahead = 1.0) {
  const m = [0, 1, 2].map((k) => people.reduce((a, p) => a + p[k], 0) / people.length), d = flat(from, m) || 1, u = [(from[0] - m[0]) / d, (from[2] - m[2]) / d]
  let side = 0, front = 0; for (const p of people) { const x = p[0] - m[0], z = p[2] - m[2]; front = Math.max(front, x * u[0] + z * u[1]); side = Math.max(side, Math.abs(z * u[0] - x * u[1])) }
  return { at: [m[0] + u[0] * (front + ahead), 0, m[2] + u[1] * (front + ahead)], yaw: Math.atan2(-u[1], u[0]), size: Math.max(1, (2 * side + 1.1) / wide) }
}
