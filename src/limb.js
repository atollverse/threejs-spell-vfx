// Bends an arm or a leg so that its end reaches a point: crouching with planted feet, low kicks, holds.
// Works on a pose (turns of each joint, place of the hips) in the fighter's own frame: x to its left, y up, z ahead.
export const mul = (a, b) => [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0], a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]]
export const about = (axis, angle) => { const s = Math.sin(angle / 2); return [axis[0] * s, axis[1] * s, axis[2] * s, Math.cos(angle / 2)] }
export const back = (q) => [-q[0], -q[1], -q[2], q[3]]
export const spin = (q, v) => { const [x, y, z, w] = q, a = 2 * (y * v[2] - z * v[1]), b = 2 * (z * v[0] - x * v[2]), c = 2 * (x * v[1] - y * v[0]); return [v[0] + w * a + y * c - z * b, v[1] + w * b + z * a - x * c, v[2] + w * c + x * b - y * a] }
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], add = (a, b, k) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], size = (a) => Math.hypot(...a) || 1e-9
const read = (t, j) => [t[j * 4], t[j * 4 + 1], t[j * 4 + 2], t[j * 4 + 3]], put = (t, j, q) => { const l = Math.hypot(...q) || 1; for (let i = 0; i < 4; i++) t[j * 4 + i] = q[i] / l }
// The shortest turn that takes one direction to another.
function arc(a, b) { const la = size(a), lb = size(b), w = 1 + dot(a, b) / la / lb; if (w < 1e-5) return [1, 0, 0, 0]; const q = [(a[1] * b[2] - a[2] * b[1]) / la / lb, (a[2] * b[0] - a[0] * b[2]) / la / lb, (a[0] * b[1] - a[1] * b[0]) / la / lb, w], l = Math.hypot(...q); return q.map((v) => v / l) }

// Place and turn of every joint.
export function whole(joints, pose) {
  const P = [], W = []
  joints.forEach((j, i) => { const q = read(pose.turns, i); if (j.parent < 0) { P.push([...pose.hips]); W.push(q) } else { P.push(add(spin(W[j.parent], j.place), P[j.parent], 1)); W.push(mul(W[j.parent], q)) } })
  return { P, W }
}
// end: number of the hand or foot; target: where it should be; pole: which way knee or elbow should point if the limb is straight.
export function reach(joints, pose, end, target, pole = [0, 0, 1], k = 1) {
  if (k <= 0) return
  const { P, W } = whole(joints, pose), low = joints[end].parent, up = joints[low].parent, root = joints[up].parent
  const t0 = add(P[end], sub(target, P[end]), k), a = size(sub(P[low], P[up])), b = size(sub(P[end], P[low])), way = sub(t0, P[up]), far = size(way), d = Math.min(a + b - .002, Math.max(Math.abs(a - b) + .02, far)), dir = way.map((v) => v / far), t = add(P[up], dir, d)
  let side = add(sub(P[low], P[up]), pole, .12); side = add(side, dir, -dot(side, dir)); const s = size(side), x = (a * a - b * b + d * d) / (2 * d), h = Math.sqrt(Math.max(0, a * a - x * x)), knee = add(add(P[up], dir, x), side, h / s)
  const U = mul(arc(sub(P[low], P[up]), sub(knee, P[up])), W[up]), L = mul(arc(sub(P[end], P[low]), sub(t, knee)), W[low])
  put(pose.turns, up, mul(back(W[root]), U)); put(pose.turns, low, mul(back(U), L)); put(pose.turns, end, mul(back(L), W[end]))
}
