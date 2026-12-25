// How a caster stands, conjures, bears a blow and falls. No filmed clip shows a man throwing a sword of light, so arms and trunk are led by a few wishes
// (where each hand should be, how the trunk leans) which are followed softly, on top of the free filmed guard and steps.
import { pose, sample, places, mix } from './motion.js'
import { mul, about, reach } from './limb.js'
import { doll } from './doll.js'
export const clamp = (v, a, b) => Math.min(b, Math.max(a, v))
const smooth = (x) => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x) }
// left hand xyz, right hand xyz (x to his left, y up, z ahead), how much the arms obey, trunk turn, trunk lean (+ forward), hips ahead, hips down.
const WISH = {
  rest: [.17, 1.24, .34, -.15, 1.20, .28, .55, 0, .02, 0, 0],
  bolt: [.12, 1.20, .30, -.03, 1.24, .46, 1, -.42, -.08, -.09, .06], boltGo: [.27, 1.02, -.02, -.03, 1.29, .60, 1, .50, .16, .13, .07],
  grasp: [.20, .98, .05, -.20, 1.12, .16, 1, -.30, .02, -.05, .05], graspGo: [.24, 1.00, .02, -.05, 1.32, .60, 1, .38, .08, .08, .05], graspUp: [.24, 1.00, .02, -.06, 1.70, .46, 1, .34, -.06, .04, .02], graspDown: [.24, .96, .02, -.02, .78, .52, 1, .44, .34, .12, .13],
  ray: [.02, 1.02, .10, -.20, 1.00, .02, 1, -.62, .05, -.08, .10], rayGo: [.075, 1.24, .60, -.075, 1.24, .60, 1, 0, .14, .13, .12],
  king: [.12, 1.98, .06, -.12, 1.98, .06, 1, 0, -.16, -.05, -.01], kingGo: [.08, 1.12, .60, -.08, 1.08, .60, 1, 0, .34, .16, .13],
  guard: [.10, 1.32, .46, -.10, 1.27, .48, 1, 0, -.03, -.06, .06], answer: [.30, 1.30, .50, -.30, 1.30, .50, 1, 0, .16, .10, .05],
  // With something in the hand (f.arm): its own way to draw back and to let go.
  'sword-rest': [.17, 1.22, .30, -.20, 1.02, .30, .8, 0, .02, 0, 0], 'sword-draw': [.16, 1.22, .34, -.26, 1.20, -.02, 1, -.46, -.05, -.10, .08], 'sword-go': [.30, 1.04, -.05, -.05, 1.26, .60, 1, .46, .16, .15, .09],
  'staff-rest': [.17, 1.22, .30, -.26, 1.12, .28, .9, 0, .02, 0, 0], 'staff-draw': [.14, 1.34, .34, -.22, 1.40, .10, 1, -.34, -.10, -.08, .05], 'staff-go': [.24, 1.30, .30, -.06, 1.26, .56, 1, .36, .12, .13, .07],
  'bow-rest': [.16, 1.10, .34, -.14, 1.02, .22, .9, 0, .02, 0, 0], 'bow-draw': [.02, 1.36, .62, -.13, 1.38, .04, 1, -.55, -.03, -.05, .04], 'bow-go': [.03, 1.36, .62, -.30, 1.36, -.12, 1, -.62, -.04, -.04, .03],
  // Into the ground: up first, then the whole body goes down after the hand; or a foot comes down (its leg is led in step()).
  palm: [.20, 1.10, .14, -.14, 1.88, .16, 1, -.30, -.12, -.06, .03], palmGo: [.26, .80, -.10, -.10, .06, .62, 1, .42, .95, .10, .54],
  fist: [.22, 1.12, .16, -.20, 1.92, .02, 1, -.44, -.14, -.08, .02], fistGo: [.34, .86, -.16, -.08, .08, .50, 1, .46, 1.0, .06, .56],
  stamp: [.44, 1.42, .10, -.44, 1.42, .10, 1, 0, -.12, -.03, .02], stampGo: [.40, .92, .06, -.40, .92, .06, 1, 0, .22, .06, .15],
  dash: [.20, .95, -.10, -.20, .98, -.05, .8, 0, .30, .10, .10],
  held: [.52, 1.38, .02, -.52, 1.38, .02, .8, 0, -.22, 0, 0], stun: [.30, 1.02, .22, -.28, 1.00, .20, .6, 0, -.12, -.04, .04]
}
export function createBody(pack, seed = 0) {
  const J = pack.joints, n = J.length, id = Object.fromEntries(J.map((j, i) => [j.name, i])), P = pose(n), old = pose(n), tmp = pose(n), two = pose(n)
  let zero = null, over = false, knee = 0
  let now = [...WISH.rest], ease = 1, long = .3, clip = 'guard', frame = seed * 17, bend = 0, swing = 0, fallen = null, was = null, at = null, clock = seed * 3.1, sway = 0
  const read = (t, j) => [t[j * 4], t[j * 4 + 1], t[j * 4 + 2], t[j * 4 + 3]], put = (t, j, q) => { for (let i = 0; i < 4; i++) t[j * 4 + i] = q[i] }
  const turn = (name, axis, angle) => put(P.turns, id[name], mul(about(axis, angle), read(P.turns, id[name])))
  const fresh = (name, from = 0, over = .16) => { if (clip === name) return; old.turns.set(P.turns); old.hips = [...P.hips]; clip = name; frame = from; ease = 0; long = over }
  function wish(f, G) {
    const a = f.act, S = a.S
    if (f.arm && (a.name === 'rest' || (a.name === 'cast' && a.id !== 'king'))) return a.name === 'rest' || (a.fired && a.since > .45 && a.id === 'bolt') ? [f.arm + '-rest', 8] : a.fired ? [f.arm + '-go', 26] : [f.arm + '-draw', 9]
    if (a.name === 'cast') {
      if (a.id === 'grasp' && a.fired) return S.stage === 'hold' ? (S.T - S.from > 1.84 ? ['graspDown', 26] : S.T - S.from > .85 ? ['graspUp', 7] : ['graspGo', 14]) : S.stage === 'spent' && a.done > .05 ? ['rest', 9] : [S.hit ? 'rest' : 'graspGo', 20]
      if (a.id === 'ray' && a.fired) return a.done ? ['rest', 8] : ['rayGo', 22]
      const id = WISH[a.id] ? a.id : 'bolt'; return a.fired || a.down ? [id + 'Go', a.since > .26 && id === 'bolt' ? 8 : 24] : [id, 11]
    }
    return a.name === 'dash' ? ['dash', 16] : a.name === 'leap' ? ['held', 9] : a.name === 'guard' ? ['guard', 24] : a.name === 'answer' ? [a.age < .16 ? 'guard' : 'answer', 20] : a.name === 'held' ? ['held', 9] : a.name === 'stun' ? ['stun', 13] : ['rest', 9]
  }
  return {
    P, id, get at() { return at }, get lies() { return fallen ? fallen.rest : 0 }, get down() { return !!fallen }, get frame() { return frame },
    jolt(k) { swing -= 4.6 * k },
    fall(push) { const here = places(J, P); fallen = doll(J, P, here, was ?? here, push, 'body', [-6, 6]) },
    // Gets up where he lies: says how far that is from where he stood.
    rise() { const h = [...P.hips]; fallen = null; old.turns.set(P.turns); old.hips = [0, h[1], 0]; clip = 'guard'; frame = 0; ease = 0; long = .60; now = [...WISH.rest]; bend = swing = 0; return h },
    // The filmed blow is over: he stays where it took him.
    get over() { return over }, leave() { const h = [...P.hips]; old.turns.set(P.turns); old.hips = [0, h[1], 0]; clip = 'guard'; frame = 0; ease = 0; long = .30; now = [...WISH.rest]; bend = swing = 0; over = false; zero = null; return h },
    reset() { fallen = null; clip = 'guard'; ease = 1; now = [...WISH.rest]; bend = swing = 0 },
    step(f, G, dt) {
      was = at; clock += dt
      if (fallen) { fallen.step(G.slow, P); at = places(J, P); return }
      const a = f.act
      if (a.name === 'blow') { if (!zero) { fresh(a.move, 0, .10); const h = pack.moves.get(a.move).track.hips; zero = [h[0] / 1e4, h[2] / 1e4]; over = false } } else if (a.name === 'win') fresh('victory', 6, .35); else if (a.name === 'dash') fresh('dash', 2, .07); else if (a.name === 'step') fresh(a.way > 0 ? 'dodge-left' : 'duck-right', 3, .07); else if (f.walk && (a.name === 'rest' || a.name === 'walk')) fresh(f.walk > 0 ? 'advance' : 'retreat', 0, .12); else if (clip !== 'guard') fresh('guard', 0, a.name === 'cast' ? .10 : .22)
      const m = pack.moves.get(clip), t = m.track; frame += dt * 30 * (clip === 'guard' ? .8 : a.name === 'blow' ? (a.age <= dt * 1.5 ? 0 : a.pace) : 1); if (clip === 'guard') frame %= m.frames - 1; else if ((clip === 'advance' || clip === 'retreat') && frame > m.frames - 6) frame = 0
      frame = Math.min(frame, m.frames - 1); sample(t, frame, P); if (a.name === 'blow') { P.hips[0] -= zero[0]; P.hips[2] -= zero[1]; over = frame >= m.frames - 2 } const root = clip === 'victory' || a.name === 'blow' ? 0 : 1; P.hips[0] *= 1 - root * .85; P.hips[2] *= 1 - root
      if (clip === 'guard' && frame > m.frames - 13) { const k = smooth((frame - m.frames + 13) / 12); sample(t, frame - m.frames + 1 + 0, tmp); tmp.hips[2] = 0; tmp.hips[0] *= .15; mix(two.turns, P.turns, tmp.turns, k); P.turns.set(two.turns); P.hips[1] += (tmp.hips[1] - P.hips[1]) * k }
      if (ease < 1) { ease = Math.min(1, ease + dt / long); const k = smooth(ease); mix(two.turns, old.turns, P.turns, k); P.turns.set(two.turns); for (let i = 0; i < 3; i++) P.hips[i] = old.hips[i] * (1 - k) + P.hips[i] * k }
      const [name, pace] = wish(f, G), to = WISH[name], k = 1 - Math.exp(-pace * dt); for (let i = 0; i < to.length; i++) now[i] += (to[i] - now[i]) * k
      swing += (-bend * 130 - swing * 13) * dt; bend = clamp(bend + swing * dt, -.75, .4)
      const free = clip === 'victory' || a.name === 'rise' || a.name === 'blow' ? 0 : a.name === 'step' ? .4 : 1, [, , , , , , arms, twist, lean, ahead, sink] = now, feet = places(J, P), airy = f.y > .02 || a.name === 'held'
      if (free) {
        // Strain shows: held rays and a held blade make the arms tremble.
        const strain = a.name === 'cast' && (a.push || (a.id === 'ray' && a.fired && !a.done)) ? .010 : a.name === 'cast' && a.more ? .005 : 0, q = (i) => Math.sin(clock * (41 + i * 13) + i) * strain; sway += ((G.push ? (G.push.lean * (G.push.S.who === f.who ? 1 : -1)) : 0) - sway) * Math.min(1, dt * 6)
        P.hips[2] += (ahead + sway * .25) * free; P.hips[1] -= sink * free
        const tilt = (lean + bend + sway * .35) * free; turn('spine', [1, 0, 0], tilt * .5); turn('chest', [1, 0, 0], tilt * .5); turn('neck', [1, 0, 0], -tilt * .55); turn('spine', [0, 1, 0], twist * .45 * free); turn('chest', [0, 1, 0], twist * .45 * free); turn('neck', [0, 1, 0], -twist * .7 * free)
        if (!airy) for (const s of ['left', 'right']) reach(J, P, id[s + 'Foot'], feet[id[s + 'Foot']], [0, 0, 1])
        else for (const [s, d] of [['left', 0], ['right', 1.7]]) { const e = smooth(f.y * 3), g = feet[id[s + 'Foot']]; reach(J, P, id[s + 'Foot'], [g[0] * .7, g[1] - .06 * e, -.10 + .10 * Math.sin(clock * 9 + d) * e], [0, 0, 1], e) }
        // The foot that stamps: up with the knee, then down hard.
        const lift = a.name === 'cast' && a.id === 'stamp' && !a.fired && !a.down ? smooth(a.age / .55) : 0; knee += (lift - knee) * (1 - Math.exp(-(lift > knee ? 12 : 45) * dt)); if (knee > .01) { const g = feet[id.rightFoot]; reach(J, P, id.rightFoot, [g[0] * .7, g[1] + .52 * knee, .24 + (g[2] - .24) * (1 - knee)], [0, 0, 1], 1) }
        for (const [s, i] of [['left', 0], ['right', 3]]) reach(J, P, id[s + 'Hand'], [now[i] + q(i), now[i + 1] + q(i + 1) - bend * .1, now[i + 2] + q(i + 2) + (ahead * .4 + bend * .35)], [s === 'left' ? .7 : -.7, -.8, -.2], arms * free)
      }
      at = places(J, P)
    }
  }
}
