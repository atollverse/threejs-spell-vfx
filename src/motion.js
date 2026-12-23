// Moves packed small: turns of each joint and the place of the hips, 30 a second.
// Everything is a function of time, so a combo can be scrubbed, slowed, filmed and shared as a list of names.
const get = async (url) => { const r = await fetch(url); if (!r.ok) throw new Error(url); return r }
// The list and its motions are two files. The list names the exact motions it was made with, so a browser that kept old ones never mixes the two.
async function pair(base, name) {
  const info = await get(`${base}${name}.json`).then((r) => r.json())
  return [info, await get(`${base}${name}.bin?v=${info.v}`).then((r) => r.arrayBuffer())]
}
const smooth = (x) => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x) }

export async function loadMoves(base) {
  const [info, bin] = await pair(base, 'moves')
  const n = info.joints.length, names = info.joints.map((j) => j.name)
  const other = names.map((s) => names.indexOf(s.startsWith('left') ? s.replace('left', 'right') : s.replace('right', 'left')))
  return { ...info, names, other, moves: new Map(info.moves.map((m) => [m.id, { ...m, track: track(bin, m.at, m.frames, n) }])) }
}
export async function loadFights(base, joints) {
  const [info, bin] = await pair(base, 'fights')
  return new Map(info.fights.map((f) => [f.id, { ...f, tracks: f.people.map((at) => track(bin, at, f.frames, joints)) }]))
}
const track = (bin, at, frames, joints) => ({ frames, joints, turns: new Int16Array(bin, at, frames * joints * 4), hips: new Int16Array(bin, at + frames * joints * 8, frames * 3) })
export const pose = (joints) => ({ turns: new Float32Array(joints * 4), hips: [0, 0, 0] })

// out = a eased towards b by k, joint by joint.
export function mix(out, a, b, k) {
  for (let j = 0; j < a.length; j += 4) {
    const d = a[j] * b[j] + a[j + 1] * b[j + 1] + a[j + 2] * b[j + 2] + a[j + 3] * b[j + 3], s = d < 0 ? -k : k, r = 1 - k
    let l = 0
    for (let i = j; i < j + 4; i++) { out[i] = a[i] * r + b[i] * s; l += out[i] * out[i] }
    l = 1 / Math.sqrt(l || 1)
    for (let i = j; i < j + 4; i++) out[i] *= l
  }
}
const A = [], B = []
export function sample(t, frame, out) {
  const f = Math.min(t.frames - 1, Math.max(0, frame)), i = Math.min(t.frames - 2, Math.floor(f)), k = f - i, w = t.joints * 4
  for (let j = 0; j < w; j++) { A[j] = t.turns[i * w + j] / 32767; B[j] = t.turns[(i + 1) * w + j] / 32767 }
  A.length = w; mix(out.turns, A, B, k)
  for (let j = 0; j < 3; j++) out.hips[j] = (t.hips[i * 3 + j] * (1 - k) + t.hips[i * 3 + 3 + j] * k) / 10000
  return out
}

// A list of move names as one motion. Each move takes over from the one before it at its `cut`, where the hips are at that moment.
export function combo(pack, ids, { ease = .17, stop = .07 } = {}) {
  const guard = pack.moves.get('guard'), fps = pack.fps, parts = [{ move: guard, at: 0, x: 0, z: 0, from: 0 }], n = pack.joints.length, tmp = pose(n), hits = []
  const start = { x: -guard.track.hips[0] / 1e4, z: -guard.track.hips[2] / 1e4 }; Object.assign(parts[0], start)
  let t = ids.length ? .45 : 0
  const push = (move) => {
    const p = parts.at(-1), h = sample(p.move.track, (t - p.at) * fps, tmp).hips, m = move.track.hips
    parts.push({ move, at: t, x: p.x + h[0] - m[0] / 1e4, z: p.z + h[2] - m[2] / 1e4 })
  }
  ids.forEach((id, i) => {
    const move = pack.moves.get(id); if (!move) return
    push(move)
    if (move.limb) hits.push({ at: t + move.hit / fps, joint: move.limb, part: parts.length - 1, id, speed: move.speed })
    t += (i === ids.length - 1 ? move.frames - 5 : move.cut) / fps
  })
  if (ids.length) push(guard)
  const length = t + (ids.length ? .9 : guard.frames / fps - .2)
  // The picture stands still for a moment at each blow.
  const real = length + hits.length * stop
  const motion = (time) => { let lost = 0; for (const h of hits) { const from = h.at + lost; if (time <= from) break; const held = Math.min(stop, time - from); lost += held; if (held < stop) break } return time - lost }
  const one = [pose(n), pose(n)]
  function at(time, out) {
    const t = motion(time); let i = parts.length - 1; while (i > 0 && parts[i].at > t) i--
    const read = (p, o) => { sample(p.move.track, p.move === guard ? ((t - p.at) * fps) % (guard.frames - 1) : (t - p.at) * fps, o); o.hips[0] += p.x; o.hips[2] += p.z; return o }
    read(parts[i], out)
    const k = smooth((t - parts[i].at) / ease)
    if (i && k < 1) { read(parts[i - 1], one[0]); mix(one[1].turns, one[0].turns, out.turns, k); out.turns.set(one[1].turns); for (let j = 0; j < 3; j++) out.hips[j] = one[0].hips[j] * (1 - k) + out.hips[j] * k }
    return out
  }
  hits.forEach((h, i) => (h.shown = h.at + i * stop))
  return { people: [at], length: real, hits: hits.map((h) => ({ ...h, actor: 0 })), marks: parts.slice(1, -1).map((p, i) => ({ id: ids[i], at: p.at + hits.filter((h) => h.at < p.at).length * stop })) }
}
// A whole fight: its freezes and slow parts are in the motion already.
export const fight = (f, fps = 30) => ({ people: f.tracks.map((t) => (time, out) => sample(t, time * fps, out)), length: f.frames / fps, hits: f.blows.map((b) => ({ shown: b.frame / fps, joint: b.joint, actor: b.actor })), marks: [] })
// Where every joint is in a pose, as [x, y, z] triples.
const Q = [], turn = (q, i, v) => { const x = q[i], y = q[i + 1], z = q[i + 2], w = q[i + 3], a = 2 * (y * v[2] - z * v[1]), b = 2 * (z * v[0] - x * v[2]), c = 2 * (x * v[1] - y * v[0]); return [v[0] + w * a + y * c - z * b, v[1] + w * b + z * a - x * c, v[2] + w * c + x * b - y * a] }
export function places(joints, p) {
  const out = []
  joints.forEach((j, i) => {
    const o = i * 4, t = p.turns
    if (j.parent < 0) { for (let k = 0; k < 4; k++) Q[o + k] = t[o + k]; out.push([...p.hips]); return }
    const u = j.parent * 4, [x, y, z, w] = [Q[u], Q[u + 1], Q[u + 2], Q[u + 3]], [X, Y, Z, W] = [t[o], t[o + 1], t[o + 2], t[o + 3]]
    Q[o] = w * X + x * W + y * Z - z * Y; Q[o + 1] = w * Y - x * Z + y * W + z * X; Q[o + 2] = w * Z + x * Y - y * X + z * W; Q[o + 3] = w * W - x * X - y * Y - z * Z
    const d = turn(Q, u, j.place), b = out[j.parent]; out.push([b[0] + d[0], b[1] + d[1], b[2] + d[2]])
  })
  return out
}
