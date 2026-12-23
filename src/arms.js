// Things to hold while trying a spell: a sword, a staff, a bow. Our own, made here from nothing, so they may be shown and handed out.
// Each stands along +y with the fist at the origin.
import * as T from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
const STEEL = [.62, .64, .68, 1], GOLD = [.95, .62, .20, 1], LEATHER = [.05, .03, .02, 0], WOOD = [.10, .055, .028, .12], GLOW = [1, .74, .36, .9]
const paint = (g, c) => { g = g.index ? g.toNonIndexed() : g; g.deleteAttribute('uv'); const n = g.attributes.position.count, a = new Float32Array(n * 4); for (let i = 0; i < n; i++) a.set(c, i * 4); g.setAttribute('color', new T.BufferAttribute(a, 4)); g.computeVertexNormals(); return g }
const lathe = (pts, c, sides = 16) => paint(new T.LatheGeometry(pts.map(([r, y]) => new T.Vector2(r, y)), sides), c)
function blade(w, t, from, to) {      // four faces meeting in a ridge, drawn out to a point
  const at = [[from, 1], [from + (to - from) * .82, .78], [to, 0]], P = [], ring = ([y, k]) => [[w * k, y, 0], [0, y, t * k], [-w * k, y, 0], [0, y, -t * k]]
  for (let i = 0; i < 2; i++) { const a = ring(at[i]), b = ring(at[i + 1]); for (let j = 0; j < 4; j++) { const k = (j + 1) % 4; P.push(...a[j], ...b[j], ...a[k], ...a[k], ...b[j], ...b[k]) } }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(new Float32Array(P.length / 3 * 2), 2)); return paint(g, STEEL)
}
const MAKE = {
  sword: () => [blade(.026, .007, .10, 1.0), lathe([[0, -.13], [.013, -.12], [.016, -.02], [.013, .08], [0, .085]], LEATHER), lathe([[0, -.175], [.020, -.165], [.026, -.148], [.018, -.128], [0, -.125]], GOLD),
    paint(new T.TubeGeometry(new T.CatmullRomCurve3([[-.115, .125, 0], [-.07, .098, 0], [0, .09, 0], [.07, .098, 0], [.115, .125, 0]].map((p) => new T.Vector3(...p))), 20, .0105, 8), GOLD), paint(new T.SphereGeometry(.018, 12, 8).translate(.115, .127, 0), GOLD), paint(new T.SphereGeometry(.018, 12, 8).translate(-.115, .127, 0), GOLD)],
  staff: () => [lathe([[0, -.92], [.016, -.90], [.020, -.4], [.017, .1], [.021, .52], [0, .54]], WOOD), lathe([[0, .50], [.032, .515], [.024, .55], [.034, .585], [0, .60]], GOLD), lathe([[0, -.96], [.022, -.94], [.020, -.86], [0, -.855]], GOLD),
    ...[0, 1, 2].map((i) => paint(new T.TubeGeometry(new T.CatmullRomCurve3([[.018, .58, 0], [.085, .66, 0], [.088, .77, 0], [.030, .87, 0]].map((p) => new T.Vector3(...p))), 16, .0085, 7).rotateY(i * 2.0944), GOLD)), paint(new T.OctahedronGeometry(.052, 0).scale(.8, 1.45, .8).translate(0, .725, 0), GLOW)],
  bow: () => [paint(new T.TubeGeometry(new T.CatmullRomCurve3([[0, -.68, -.17], [0, -.62, -.10], [0, -.38, .02], [0, -.12, .02], [0, .12, .02], [0, .38, .02], [0, .62, -.10], [0, .68, -.17]].map((p) => new T.Vector3(...p))), 48, .0135, 8), WOOD), lathe([[0, -.09], [.020, -.08], [.018, 0], [.020, .08], [0, .09]], LEATHER).translate(0, 0, .018), paint(new T.SphereGeometry(.017, 10, 8).translate(0, .685, -.175), GOLD), paint(new T.SphereGeometry(.017, 10, 8).translate(0, -.685, -.175), GOLD)]
}
export function arm(kind) {
  const m = new T.Mesh(mergeGeometries(MAKE[kind]())); if (kind === 'sword') m.geometry.rotateY(Math.PI / 2); m.frustumCulled = false; m.matrixAutoUpdate = false
  if (kind !== 'bow') return { mesh: m, string: null }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(9, 3)); const s = new T.Line(g, new T.LineBasicMaterial({ color: 0xd8c08a })); s.frustumCulled = false; return { mesh: m, string: s }
}
