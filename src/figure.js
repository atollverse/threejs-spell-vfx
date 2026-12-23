// Our own fighter: a jointed figure of dark wood and gold on our own skeleton. Made here from nothing, so it may be shown and handed out.
// Skeleton: stands in a T, y up, faces +z, no turned joints, names as in VRM.
import * as T from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
const LOOKS = { dark: { wood: [.040, .036, .034, 0], joint: [.95, .62, .20, 1], cloth: [.012, .012, .014, 0] }, pale: { wood: [.42, .38, .32, 0], joint: [.33, .06, .045, .55], cloth: [.20, .05, .045, 0] } }

const more = (wood, joint, cloth) => ({ wood: [...wood, 0], joint, cloth: [...cloth, 0] })
Object.assign(LOOKS, {
  ash: more([.30, .27, .22], [.10, .09, .08, .3], [.10, .12, .09]), rust: more([.20, .055, .025], [.35, .30, .26, .8], [.05, .03, .025]),
  slate: more([.055, .075, .10], [.60, .66, .74, 1], [.02, .03, .05]), blood: more([.17, .012, .018], [.05, .045, .045, .9], [.03, .005, .008]), gilt: more([.62, .38, .11], [.03, .028, .03, .6], [.05, .035, .02])
})
export function skeleton(joints) {
  const bones = joints.map((j) => { const b = new T.Bone(); b.name = j.name; b.position.fromArray(j.place); return b })
  joints.forEach((j, i) => j.parent >= 0 && bones[j.parent].add(bones[i]))
  bones[0].updateMatrixWorld(true)
  return { bones, skeleton: new T.Skeleton(bones), at: Object.fromEntries(bones.map((b) => [b.name, new T.Vector3().setFromMatrixPosition(b.matrixWorld)])) }
}
export function fighter(joints, look = 'dark') {
  const { bones, skeleton: skin, at } = skeleton(joints), C = LOOKS[look], parts = [], id = Object.fromEntries(joints.map((j, i) => [j.name, i])), v = (...a) => new T.Vector3(...a)
  const add = (g, bone, colour) => {
    const n = g.attributes.position.count, c = new Float32Array(n * 4), si = new Uint16Array(n * 4), sw = new Float32Array(n * 4)
    for (let i = 0; i < n; i++) { c.set(colour, i * 4); si[i * 4] = id[bone]; sw[i * 4] = 1 }
    g.deleteAttribute('uv'); g.setAttribute('color', new T.BufferAttribute(c, 4)); g.setAttribute('skinIndex', new T.BufferAttribute(si, 4)); g.setAttribute('skinWeight', new T.BufferAttribute(sw, 4)); parts.push(g)
  }
  // A turned piece from a to b; rings: [how far along, radius]; wide and deep press it flat.
  const turned = (bone, a, b, rings, colour = C.wood, wide = 1, deep = 1, sides = 22) => {
    const d = v().subVectors(b, a), len = d.length(), curve = new T.CatmullRomCurve3(rings.map(([t, r]) => v(r, t * len, 0)), false, 'centripetal')
    const g = new T.LatheGeometry(curve.getPoints(rings.length * 5).map((p) => new T.Vector2(Math.max(p.x, .0005), p.y)), sides); g.scale(wide, 1, deep)
    g.applyQuaternion(new T.Quaternion().setFromUnitVectors(v(0, 1, 0), d.normalize())); g.translate(a.x, a.y, a.z); add(g, bone, colour)
  }
  const ball = (bone, p, r, colour = C.joint, s = [1, 1, 1]) => { const g = new T.SphereGeometry(r, 22, 16); g.scale(...s); g.translate(p.x, p.y, p.z); add(g.toNonIndexed ? g : g, bone, colour) }
  const up = (p, y, x = 0, z = 0) => v(p.x + x, p.y + y, p.z + z)
  // Trunk
  turned('hips', up(at.hips, -.125), up(at.hips, .085), [[0, .02], [.10, .085], [.42, .150], [.74, .142], [.95, .105], [1, .02]], C.cloth, 1.06, .78)
  turned('hips', up(at.hips, .045), up(at.hips, .085), [[0, .02], [.1, .146], [.5, .154], [.9, .146], [1, .02]], C.joint, .98, .74)
  ball('spine', up(at.spine, .035), .098, C.joint, [1.12, 1, .86])
  turned('spine', up(at.spine, -.005), up(at.spine, .165), [[0, .02], [.08, .105], [.5, .124], [.9, .118], [1, .02]], C.wood, 1.08, .80)
  turned('chest', up(at.chest, -.02), up(at.chest, .262), [[0, .02], [.05, .112], [.38, .158], [.70, .170], [.90, .128], [1, .03]], C.wood, 1.10, .74, 28)
  for (const k of [-1, 1]) ball('chest', up(at.chest, .135, .078 * k, .058), .082, C.wood, [1.08, .80, .74])
  turned('neck', up(at.neck, -.03), up(at.head, .03), [[0, .056], [.5, .049], [1, .052]], C.joint)
  // Head: a smooth mask with one gold line down the face
  ball('head', up(at.head, .105, 0, .012), .108, C.wood, [.84, 1.16, .98])
  turned('head', up(at.head, .0, 0, .040), up(at.head, .09, 0, .048), [[0, .012], [.2, .044], [.7, .066], [1, .03]], C.wood, .95, .98)
  { const g = new T.TorusGeometry(.1145, .0045, 8, 40, Math.PI * .86); g.rotateY(-Math.PI / 2); g.rotateX(.36); g.scale(1, 1.075, .965); g.translate(at.head.x, at.head.y + .105, at.head.z + .012); add(g, 'head', C.joint) }
  for (const s of ['left', 'right']) {
    const k = s === 'left' ? 1 : -1, [sh, ua, la, ha, ul, ll, fo, to] = ['Shoulder', 'UpperArm', 'LowerArm', 'Hand', 'UpperLeg', 'LowerLeg', 'Foot', 'Toes'].map((n) => at[s + n])
    turned(s + 'Shoulder', up(sh, -.005), up(ua, 0, -.02 * k), [[0, .045], [.5, .060], [1, .050]], C.wood, 1, .9)
    ball(s + 'UpperArm', ua, .060)
    turned(s + 'UpperArm', up(ua, 0, .012 * k), up(la, 0, -.022 * k), [[0, .038], [.12, .058], [.42, .055], [.80, .041], [1, .026]])
    ball(s + 'LowerArm', la, .039)
    turned(s + 'LowerArm', up(la, 0, .016 * k), up(ha, 0, -.012 * k), [[0, .028], [.14, .045], [.40, .044], [.84, .029], [1, .022]])
    turned(s + 'LowerArm', up(ha, 0, -.070 * k), up(ha, 0, -.018 * k), [[0, .02], [.1, .0365], [.9, .0335], [1, .02]], C.joint)
    ball(s + 'Hand', ha, .025)
    // A closed fist
    ball(s + 'Hand', up(ha, -.002, .062 * k), .044, C.wood, [1.10, .82, 1]); ball(s + 'Hand', up(ha, -.010, .088 * k, 0), .034, C.wood, [.72, .98, 1.18]); ball(s + 'Hand', up(ha, -.020, .058 * k, .036), .019, C.wood, [1.7, .9, .9])
    ball(s + 'UpperLeg', up(ul, 0, .012 * k), .080)
    turned(s + 'UpperLeg', up(ul, -.015, .008 * k), up(ll, .03), [[0, .055], [.10, .087], [.35, .086], [.78, .058], [1, .036]])
    ball(s + 'LowerLeg', up(ll, 0, 0, .004), .052)
    turned(s + 'LowerLeg', up(ll, -.022), up(fo, .025), [[0, .036], [.14, .053], [.34, .056], [.74, .036], [1, .028]], C.wood, 1, 1.08)
    turned(s + 'LowerLeg', up(fo, .095), up(fo, .035), [[0, .02], [.1, .042], [.9, .039], [1, .02]], C.joint)
    ball(s + 'Foot', fo, .038)
    turned(s + 'Foot', v(fo.x, fo.y - .043, fo.z - .055), v(to.x, to.y + .005, to.z + .015), [[0, .012], [.10, .036], [.45, .042], [.85, .040], [1, .02]], C.wood, 1.02, .92)
    ball(s + 'Toes', up(to, .002, 0, .028), .040, C.wood, [1.05, .62, 1.35])
  }
  const g = mergeGeometries(parts.map((p) => (p.index ? p.toNonIndexed() : p))), m = new T.SkinnedMesh(g)
  g.computeBoundingSphere(); m.frustumCulled = false; m.name = 'fighter'
  m.add(bones[0]); m.bind(skin, new T.Matrix4())
  return { mesh: m, bones, joint: Object.fromEntries(bones.map((b) => [b.name, b])), wear(p) { bones.forEach((b, i) => b.quaternion.fromArray(p.turns, i * 4)); bones[0].position.fromArray(p.hips); m.updateMatrixWorld(true) } }
}
