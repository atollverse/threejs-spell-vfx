// A knocked-out body falls by itself: points at the joints, held at their distances, pulled down, stopped by the floor.
// Works in the fighter's own frame (metres, y up, it faces +z) and writes a pose like any filmed motion.
import { Quaternion, Matrix4, Vector3 } from 'three'
const T = 1 / 120, V = (a) => new Vector3(...a)
const RADIUS = { hips: .11, chest: .13, neck: .09, head: .10, Shoulder: .1, UpperArm: .07, LowerArm: .05, Hand: .05, UpperLeg: .09, LowerLeg: .06, Foot: .05, Toes: .03 }
const frame = (up, side) => { const y = up.clone().normalize(), x = side.clone().addScaledVector(y, -side.dot(y)).normalize(); return new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(x, y, x.clone().cross(y))) }

export function doll(joints, pose, at, was, push, zone, walls = [-99, 99]) {
  const names = joints.map((j) => j.name), id = Object.fromEntries(names.map((s, i) => [s, i])), P = at.map(V), O = []
  let heavy = 1, rest = 0
  const weight = (s) => ({ head: zone === 'head' ? 1.5 : .8, neck: zone === 'head' ? 1.25 : .9, chest: zone === 'legs' ? .6 : 1.1, hips: zone === 'head' ? .8 : 1 }[s] ?? (/Shoulder|UpperArm/.test(s) ? 1 : /Leg|Foot|Toes/.test(s) ? (zone === 'legs' ? 1.1 : zone === 'head' ? .15 : .35) : .7))
  names.forEach((s, i) => { const v = V(at[i]).sub(V(was[i])).multiplyScalar(60).clampLength(0, 4); v.addScaledVector(V(push), weight(s)); O.push(P[i].clone().addScaledVector(v, -T)) })
  const rod = [], p = (s) => P[id[s]], hold = (a, b, low = 1, high = 1, k = 1) => rod.push([id[a], id[b], p(a).distanceTo(p(b)), low, high, k]), limit = (a, b, low, high, k = .6) => rod.push([id[a], id[b], 1, low, high, k])
  const all = (list) => list.forEach((a, i) => list.slice(i + 1).forEach((b) => hold(a, b)))
  all(['hips', 'leftUpperLeg', 'rightUpperLeg']); all(['chest', 'neck', 'leftShoulder', 'rightShoulder', 'leftUpperArm', 'rightUpperArm'])
  hold('hips', 'spine'); hold('spine', 'chest'); hold('neck', 'head'); limit('hips', 'chest', .19, .30, .9); limit('spine', 'leftUpperLeg', .14, .19, .9); limit('spine', 'rightUpperLeg', .14, .19, .9)
  limit('hips', 'neck', .36, .56); limit('head', 'chest', .26, .42)
  for (const [a, b] of [['left', 'left'], ['right', 'right']]) limit(a + 'UpperLeg', b + 'UpperArm', .34, .60)
  for (const [a, b] of [['left', 'right'], ['right', 'left']]) limit(a + 'UpperLeg', b + 'UpperArm', .40, .66)
  for (const s of ['left', 'right']) {
    hold(s + 'UpperArm', s + 'LowerArm'); hold(s + 'LowerArm', s + 'Hand'); hold(s + 'UpperLeg', s + 'LowerLeg'); hold(s + 'LowerLeg', s + 'Foot'); hold(s + 'Foot', s + 'Toes'); limit(s + 'LowerLeg', s + 'Toes', .36, .52)
    limit(s + 'UpperArm', s + 'Hand', .20, 2); limit(s + 'UpperLeg', s + 'Foot', .34, 2); limit(s + 'Hand', 'chest', .16, 2); limit(s + 'LowerLeg', 'chest', .34, 2); limit(s + 'Foot', 'hips', .30, 2)
  }
  limit('leftLowerLeg', 'rightLowerLeg', .15, .95); limit('leftFoot', 'rightFoot', .13, 1.2)
  const size = names.map((s) => RADIUS[s] ?? RADIUS[s.replace(/left|right/, '')] ?? .09), d = new Vector3()

  // How each joint was turned when the fall began; from then on it follows its bone.
  const W = [], first = {}
  joints.forEach((j, i) => { const q = new Quaternion().fromArray(pose.turns, i * 4); W.push(j.parent < 0 ? q : W[j.parent].clone().multiply(q)) })
  const hipsFrame = () => frame(p('spine').clone().sub(p('leftUpperLeg').clone().add(p('rightUpperLeg')).multiplyScalar(.5)), p('leftUpperLeg').clone().sub(p('rightUpperLeg')))
  const chestFrame = () => frame(p('neck').clone().sub(p('chest')), p('leftUpperArm').clone().sub(p('rightUpperArm')))
  const child = { spine: 'chest', neck: 'head', leftShoulder: 'leftUpperArm', rightShoulder: 'rightUpperArm' }
  for (const s of ['left', 'right']) Object.assign(child, { [s + 'UpperArm']: s + 'LowerArm', [s + 'LowerArm']: s + 'Hand', [s + 'UpperLeg']: s + 'LowerLeg', [s + 'LowerLeg']: s + 'Foot', [s + 'Foot']: s + 'Toes' })
  first.hips = hipsFrame(); first.chest = chestFrame()
  const dir = (s) => p(child[s]).clone().sub(p(s)).normalize(), aim = names.map((s) => (child[s] ? dir(s) : null)), Q = W.map((q) => q.clone())
  let spare = 0, floor = false

  function once() {
    for (let i = 0; i < P.length; i++) {
      const v = d.copy(P[i]).sub(O[i]).multiplyScalar(.9975); O[i].copy(P[i]); P[i].add(v); P[i].y -= 9.81 * heavy * T * T
    }
    for (let k = 0; k < 14; k++) {
      for (const [a, b, l, low, high, s] of rod) { d.copy(P[b]).sub(P[a]); const r = d.length() || 1e-6, want = Math.min(l * high, Math.max(l * low, r)); if (want === r) continue; d.multiplyScalar((r - want) / r * .5 * s); P[a].add(d); P[b].sub(d) }
      // Knees and elbows bend one way only.
      const front = d.set(0, 0, 1).applyQuaternion(hipsFrame()).clone()
      for (const s of ['left', 'right']) { const m = p(s + 'UpperLeg').clone().add(p(s + 'Foot')).multiplyScalar(.5), w = p(s + 'LowerLeg').clone().sub(m).dot(front); if (w < .02) { p(s + 'LowerLeg').addScaledVector(front, (.02 - w) * .5); p(s + 'Foot').addScaledVector(front, (w - .02) * .25); p(s + 'UpperLeg').addScaledVector(front, (w - .02) * .1) } }
      for (let i = 0; i < P.length; i++) if (P[i].z < walls[0]) P[i].z = walls[0]; else if (P[i].z > walls[1]) P[i].z = walls[1]
      for (let i = 0; i < P.length; i++) if (P[i].y < size[i]) { if (i === id.chest || i === id.hips) floor = true; P[i].y = size[i]; O[i].x += (P[i].x - O[i].x) * .10; O[i].z += (P[i].z - O[i].z) * .10; if (O[i].y > P[i].y) O[i].y = P[i].y + (O[i].y - P[i].y) * .5 }
    }
  }
  const turned = (from, to) => to.clone().multiply(from.clone().invert())
  return {
    get floor() { return floor }, get rest() { return rest },
    // The feet are swept from under it: they fly up and forward, the trunk goes over backwards.
    trip() { names.forEach((s, i) => { const v = /Foot|Toes/.test(s) ? [0, 3.0, 4.2] : /LowerLeg/.test(s) ? [0, 2.6, 2.6] : /UpperLeg|hips/.test(s) ? [0, 1.0, .3] : /head|neck/.test(s) ? [0, -.4, -1.7] : [0, .1, -1.2]; O[i].copy(P[i]).addScaledVector(V(v), -T) }) },
    // Struck again before it lands: thrown up anew, a little heavier each time.
    hit(push, where) { zone = where; heavy = Math.min(2.4, heavy + .18); names.forEach((s, i) => { const v = P[i].clone().sub(O[i]).multiplyScalar(.15 / T); v.addScaledVector(V(push), .35 + .65 * weight(s)); O[i].copy(P[i]).addScaledVector(v, -T) }) },
    step(slow, out) {
      if (floor) rest += slow / 60; spare += slow / 60; while (spare >= T) { spare -= T; once() }
      const hip = turned(first.hips, hipsFrame()), chest = turned(first.chest, chestFrame())
      joints.forEach((j, i) => {
        const s = j.name
        if (s === 'hips') Q[i].copy(hip).multiply(W[i]); else if (s === 'chest') Q[i].copy(chest).multiply(W[i])
        else if (!child[s]) Q[i].copy(Q[j.parent]).multiply(W[j.parent].clone().invert().multiply(W[i]))
        else { const base = s === 'spine' ? hip : /Shoulder|UpperArm|LowerArm|neck/.test(s) ? chest : hip, now = dir(s), was = aim[i].clone().applyQuaternion(base); Q[i].setFromUnitVectors(was, now).multiply(base.clone().multiply(W[i])) }
      })
      joints.forEach((j, i) => { const q = j.parent < 0 ? Q[i] : Q[j.parent].clone().invert().multiply(Q[i]); q.toArray(out.turns, i * 4) })
      out.hips = p('hips').toArray()
    }
  }
}
