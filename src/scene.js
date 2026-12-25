// Acts out one cast with everything chosen for it: casters, friends and foes, every shot on its own clock.
// Runs in steps of 1/60 s without pictures and always the same for the same choices; the page keeps every step as a note and can go to any of them.
import { createBody, clamp } from './caster.js'
import { KIND } from './options.js'
import { zones, struck } from './fx/crowd.mjs'
import { crowd, circle, lane, formation, aims, around, chain, cover, dice } from './plan.js'
const DT = 1 / 60, UP = 1.25, HAND = .42, DEG = Math.PI / 180
// The usual seconds of each kind; the sheet of a spell may give its own.
// fire: second of its film at which it leaves the hand. cast: how long the hand takes for that. fly, end: how fast the film runs on, before and after the blow.
const USUAL = {
  bolt: { fire: 1.25, cast: .75, fly: 1.35, end: 1.6, after: 2.2 }, king: { fire: 2.0, cast: 1.25, fly: 1, end: 1.1, after: 2.6 },
  grasp: { fire: 1.35, cast: .8, fly: 1.55, end: 1.55, after: 3.4 }, ray: { fire: 1.30, cast: .8, fly: 1.25, end: 1.6, after: 0 }, shield: {},
  slash: { fire: 1.05, cast: .7, fly: 1.35, end: 1.4, after: 1.9 },
  // Over the ground: the film begins with the arm coming down. By hand or foot: the film goes with the blow, its own seconds are used.
  ground: { cast: .80, fly: 1.45, end: 1.45, after: 3.4 }, melee: { cast: 0, fly: 1, end: 1, after: 1.6 }
}
// How a spell is acted out. What its file says of itself goes before the sheet.
export const way = (spell, sheet) => (spell?.has?.melee ? 'melee' : spell?.open && spell.area ? 'ground' : sheet.like)
export const HP = 150
export const harm = (k, power) => Math.round(k.harm * FORCE[power].blow)
const FORCE = { light: { size: .78, pace: 1.2, power: 0, blow: .75 }, normal: { size: 1, pace: 1, power: 0, blow: 1 }, strong: { size: 1.22, pace: .92, power: 1, blow: 1.3 } }
const rise = (T) => { const s = (a, b) => { const k = clamp((T - a) / (b - a), 0, 1); return k * k * (3 - 2 * k) }; return s(.85, 1.5) * (1 - clamp((T - 1.84) / .18, 0, 1) ** 2) }

// What the caster holds. hand: which one; long: from the fist to the point the spell leaves; the rest: which way it points (x to his left, y up, z ahead).
export const ARMS = { sword: { hand: 'right', long: .98, rest: [.10, .42, .90], draw: [.04, .06, 1], go: [0, .01, 1], up: [0, .95, -.30], ward: [.75, .65, .15] }, staff: { hand: 'right', long: .86, rest: [.02, 1, .10], draw: [.05, .52, .85], go: [0, .30, .95], up: [0, 1, 0], ward: [.30, .95, .10] }, bow: { hand: 'left', long: .06, rest: [.15, .80, .58], draw: [0, 1, .02], go: [0, 1, .05], up: [0, 1, 0], ward: [.2, .95, .2] } }

// The blow a melee spell is tied to: which of the filmed moves, where it lands (ahead, up, to his right) and which second of the spell's film goes with a picture of the move.
export function blowOf(spell, pack) {
  const from = spell.caster.from, move = pack.moves.has(from.fight) ? from.fight : /foot|ball|toe/i.test(from.limb) ? 'side-kick' : 'cross', hit = move === from.fight ? from.blow : pack.moves.get(move).hit, out = spell.origin[0] - spell.caster.x, f = spell.flashes[0].at
  return { move, hit, slow: from.slow, out, reach: spell.scenes.person.reach, at: [f[0] - spell.caster.x, f[1], f[2]], deep: .08, film: (frame) => 1 + (frame - hit) / 30 * from.slow }
}
export function createScene(pack, fx, id, o, dist) {
  const like = (x) => way(fx[x], KIND[x]), hows = {}, HOW = (x) => (hows[x] ??= { ...USUAL[like(x)], ...(like(x) === 'ground' ? { fire: fx[x].caster.beats.tear } : {}), ...KIND[x].acts }), one = (kind) => (like(id) === kind ? id : Object.keys(KIND).find((x) => fx[x] && KIND[x].like === kind)), kind0 = like(id), SHIELD = one('shield'), BOLT = one('bolt')
  const r = dice(o.seed + 11), force = FORCE[o.power], G = { time: 0, slow: 1, shake: 0, stop: 0, f: [], spells: [], bursts: [], rings: [], push: null, over: false, frame: 0, spans: [] }
  const person = (role, at, yaw, look, side) => { const f = { n: G.f.length, role, who: side, look, x: at[0], y: 0, z: at[2], yaw, act: { name: 'rest', age: 0 }, body: createBody(pack, G.f.length), slide: null, due: 0, hp: HP, shield: null }; G.f.push(f); return f }
  const set = (f, name, more = {}) => (f.act = { name, age: 0, ...more }), chest = (f) => [f.x, UP + f.y, f.z], hand = (f) => (f.arm ? f.point ?? [f.x + Math.cos(f.yaw) * .9, UP, f.z - Math.sin(f.yaw) * .9] : [f.x + Math.cos(f.yaw) * HAND, UP, f.z - Math.sin(f.yaw) * HAND]), later = []
  const after = (t, run) => later.push({ at: G.time + t, run }), toward = (a, b) => Math.atan2(-(b[2] - a[2]), b[0] - a[0])
  let made = 0; const fresh = []
  const strikes = (S, far) => fx[S.fx].strikes(Math.max(.4, far / S.size))
  // part: an effect of its own for the leap, the burst, the weapon or the group, where the spell has one (fx 'name_part').
  const conjure = (x, f, { part, ...more }) => { const own = part && fx[`${x}_${part}`] ? `${x}_${part}` : x, S = { n: ++made, id: x, fx: own, kind: like(x), who: f.who, T: 0, stage: 'cast', at: hand(f), yaw: f.yaw, pitch: 0, reach: 8, hit: 2, power: force.power, broken: 0, lean: 0, size: (like(x) === 'king' ? Math.min(1, force.size) : force.size) * (fx[own].size ?? 1), ...more }; fresh.push(S); return S }
  // A part that only plays: the burst over the floor, the power that gathers on the weapon.
  const plays = (x, part, f, more) => { if (fx[`${x}_${part}`]) conjure(x, f, { part, kind: 'part', stage: 'part', ...more }) }
  function aim(S, v) { const p = chest(v), dx = p[0] - S.at[0], dz = p[2] - S.at[2], dy = p[1] - S.at[1], far = Math.hypot(dx, dz); S.yaw = Math.atan2(-dz, dx); S.pitch = Math.atan2(dy, far); S.far = Math.hypot(far, dy); S.reach = Math.max(.6, S.far - .13) }
  const tip = (S, x) => { const c = Math.cos(S.pitch); return [S.at[0] + Math.cos(S.yaw) * c * x, S.at[1] + Math.sin(S.pitch) * x, S.at[2] - Math.sin(S.yaw) * c * x] }

  // ---- harm: only the last blow a person gets throws him down, the ones before make him stagger ----------------------
  function thrown(v, from, blow, k = 1) {
    const d = [v.x - from[0], v.z - from[2]], l = Math.hypot(...d) || 1, fz = (d[0] * Math.cos(v.yaw) - d[1] * Math.sin(v.yaw)) / l, fx1 = (-d[0] * Math.sin(v.yaw) - d[1] * Math.cos(v.yaw)) / l, [h, u] = blow === 'up' ? [1.5, 5.4] : [4.4, 1.9]
    if (v.act.name === 'down') return
    v.y = 0; v.slide = null; v.body.fall([fx1 * h * k, u * k, fz * h * k]); set(v, 'down')
  }
  function hurt(v, from, { last = true, k = 1, blow = o.blow, cost = 0 } = {}) {
    cost = Math.min(v.hp, Math.round(cost)); v.hp -= cost; if (cost) mark('impact', { who: v.n, cost, out: v.hp <= 0 }); if (v.hp <= 0) { last = true; if (blow === 'stagger') blow = 'back' }
    if (v.act.name === 'down') return
    if (v.act.name === 'cast' && v.act.S && v.act.S.stage === 'cast') v.act.S.stage = 'gone', v.act.S.gone = 0
    if (blow === 'stagger' || !last) { set(v, 'stun', { long: .55 }); v.body.jolt(.9 * k) } else thrown(v, from, blow, force.blow * k)
    G.shake = Math.max(G.shake, .45 * k * force.blow); G.stop = Math.max(G.stop, last ? 4 : 2)
  }
  const cost = (S) => harm(KIND[S.id], o.power) * .85 ** (S.jump ?? 0)
  // What the strip of time shows: who did what, from which step to which.
  const mark = (track, more, from = G.frame, to = from + 24) => { const m = { track, from, to, ...more }; G.spans.push(m); return m }
  function landed(S, v, { quiet = false } = {}) {
    const at = chest(v); v.due--; hurt(v, S.src ?? S.at, { last: v.due <= 0, cost: cost(S) }); if (!quiet) G.bursts.push({ at, way: [Math.cos(S.yaw), .2, -Math.sin(S.yaw)], born: G.time, size: 1.2 * force.size }); spreads(S, v)
  }
  function spreads(S, v) {
    if (o.spread === 'around' && !S.jump) {
      const foes = G.f.filter((f) => f.role === 'foe'), here = [v.x, 0, v.z]; if (fx[S.id + '_around']) plays(S.id, 'around', G.f[0], { at: [v.x, UP, v.z], yaw: S.yaw, reach: o.radius, who: S.who }); else G.rings.push({ at: here, born: G.time, radius: o.radius, who: S.who }); G.shake = Math.max(G.shake, .8)
      for (const h of around(here, foes.map((f) => [f.x, 0, f.z]), o.radius)) { const f = foes[h.i]; if (f === v || f.act.name === 'held') continue; after(h.after, () => { if (f.guards) { f.body.jolt(.4); return } hurt(f, here, { last: f.due <= 0, k: 1 - .45 * h.far / o.radius, cost: harm(KIND[S.id], o.power) * (1 - .6 * h.far / o.radius) }) }) }
    }
    if (o.spread === 'chain') {
      const foes = G.f.filter((f) => f.role === 'foe'), way = S.way ?? chain(foes.indexOf(v), foes.map((f) => [f.x, 0, f.z]), o.jumps), k = (S.jump ?? 0) + 1
      if (way[k] === undefined) return
      const next = foes[way[k]], Q = conjure(S.id, G.f[0], { who: S.who, stage: 'fly', T: HOW(S.id).fire, at: chest(v), size: S.size * .9, way, jump: k, v: next, src: chest(v), hit: S.kind === 'ray' ? 1 : 0, part: 'chain' }); next.due++; aim(Q, next); Q.at = tip(Q, .3); aim(Q, next)
    }
  }

  // ---- the attack ----------------------------------------------------------------------------------------------------
  const mixed = ['take', 'block', 'dodge'].map((x) => [r(), x]).sort((a, b) => a[0] - b[0]).map((x) => x[1]), reply = (i) => (o.reply === 'mix' ? mixed[i % 3] : o.reply === 'answer' ? (i ? 'take' : 'answer') : o.reply)
  function throws(f, foes, list, form, begin) {
    const kind = kind0
    const m = HOW(id), cast = m.cast / force.pace, places = formation(form, list.length, hand(f), f.yaw), single = list.length === 1 || kind === 'ray' || kind === 'grasp'
    after(begin, () => {
      const places = formation(form, list.length, hand(f), f.yaw); set(f, 'cast', { id: kind, fired: false }); if (f.arm) plays(id, 'arm', f, { long: cast, count: 0, holder: f })      // from where he stands by now
      list.forEach((i, k) => {
        const p = single || form === 'stream' ? { at: hand(f), wait: kind === 'ray' || kind === 'grasp' ? 0 : places[k].wait } : places[k], v = foes[i], late = form === 'stream' && !single ? p.wait : 0
        after(late, () => { const S = conjure(id, f, { at: p.at, v, count: 0, long: form === 'stream' && k ? .28 : cast + (form === 'stream' ? 0 : p.wait) }); if (!f.act.S || f.act.S.stage !== 'cast') f.act.S = S; S.first = k === 0; S.end = k === list.length - 1; S.off = p.at.map((x, j) => x - hand(f)[j]); aim(S, v) })
      })
    })
    return begin + cast + (places.at(-1).wait || 0)
  }
  function release(S) {
    const f = G.f.find((p) => p.act.S === S) ?? G.f.find((p) => p.who === S.who && p.act.name === 'cast'); if (S.v.hp <= 0 && S.v.role === 'foe') { const left = G.f.filter((p) => p.role === 'foe' && p.hp > 0); if (left.length) { S.v.due--; S.v = left[S.n % left.length]; S.v.due++ } }
    const v = S.v
    S.T = HOW(S.id).fire; S.stage = 'fly'; if (S.kind !== 'bolt' || o.form !== 'crown') S.src = [...S.at]; S.src ??= hand(f); aim(S, v)
    if (f?.act.name === 'cast') { f.act.fired = true; f.act.since = 0; f.act.S = S; f.act.end = S.end }
    S.hit = S.kind === 'ray' ? 1 : 0
    const how = v.reply ?? 'take', T1 = (strikes(S, S.reach) - S.T) / (HOW(S.id).fly * force.pace)
    if (how === 'answer' && S.kind === 'ray') { S.hit = 0; S.clash = true; S.T = HOW(id).fire; return }
    if (how === 'dodge') { S.miss = true; if (S.kind !== 'grasp') { S.hit = 2; S.reach = 18 } after(Math.max(0, T1 - .30), () => { if (v.act.name !== 'step') { const way = (v.n % 2 ? 1 : -1); set(v, 'step', { way }); v.slide = { from: v.z, to: v.z + way * 1.0, t: 0 } } }) }
    if (how === 'block' && S.kind !== 'grasp') { S.held = true; S.reach = Math.max(.6, S.reach - .44); if (!v.shield) raise(v) }
  }
  function raise(v, more = {}) { set(v, 'guard'); v.guards = true; v.shield = conjure(SHIELD, v, { stage: 'wait', T: .45, size: 1, power: 0, who: v.who, ...more }); return v.shield }
  // A blow on a shield. It cracks and holds, or gives way.
  function borne(W, at) {
    mark('impact', { held: true })
    W.took = (W.took ?? 0) + 1; G.bursts.push({ at, way: [0, 1, 0], born: G.time, size: 1.4 * Math.sqrt(W.size) }); G.shake = Math.max(G.shake, .4); G.stop = Math.max(G.stop, 3)
    for (const f of W.behind ?? []) f.body.jolt(.25)
    if (W.took >= (W.holds ?? 99)) { W.stage = 'melt'; W.T = fx[W.fx].guard.gone; for (const f of W.behind ?? []) f.guards = false; G.shake = 1; G.stop = 7; return }
    W.stage = 'crack'; W.T = fx[W.fx].guard.blow
  }

  // ---- over the ground: one cast, everybody in it is struck in his own moment (the sums of fx/crowd.mjs, the same as in the game) ----
  function stamps(f, foes, begin) {
    const m = HOW(id), cast = m.cast / force.pace, spell = fx[id]
    after(begin, () => {
      set(f, 'cast', { id: spell.caster.acting, fired: false })
      const c = Math.cos(f.yaw), s = Math.sin(f.yaw), out = spell.origin[0] - spell.caster.x, at = [f.x + c * out, UP, f.z - s * out], far = spell.area.aim ?? Math.hypot(foes[0].x - at[0], foes[0].z - at[2]), S = conjure(id, f, { at, v: foes[0], count: 0, long: cast, size: 1, reach: spell.area.aim ? far + 1.2 : far, hit: spell.area.aim ? 2 : 0 }); S.end = true; f.act.S = S
      const zs = zones(spell, far, force.power); S.due = foes.map((v) => { const dx = v.x - at[0], dz = v.z - at[2], h = struck(zs, [dx * c - dz * s, dx * s + dz * c], far)[0]; return h && { v, ...h, high: zs[h.zone].high, lane: zs[h.zone].lane } }).filter(Boolean)
      // Those who will not take it: over a ring one leaps, out of a lane one steps, or a shield goes up.
      for (const h of S.due) {
        const v = h.v, t = cast + (h.seconds - m.fire) / (m.fly * force.pace), how = v.reply
        if (how === 'dodge') after(Math.max(0, t - (h.lane ? .42 : .36)), () => { h.free = true; if (h.lane) { const side = v.z >= f.z ? 1 : -1; set(v, 'step', { way: side }); v.slide = { from: v.z, to: f.z + side * (h.lane.half + .75), t: 0 } } else { set(v, 'leap'); v.leap = { t: 0, long: .82, high: h.high + .45 } } })
        if (how === 'block') after(Math.max(0, t - .5), () => raise(v))
      }
    })
    return begin + cast
  }
  function spill(S) {
    const m = HOW(S.id)
    if (S.stage === 'cast') { const f = G.f.find((p) => p.act.S === S); S.count += DT; S.T = m.fire * Math.min(1, S.count / S.long); if (f && S.count > S.long - .15) f.act.down = true; if (S.count < S.long) return true; S.stage = 'fly'; S.T = m.fire; if (f) { f.act.fired = true; f.act.since = 0; f.act.end = true } G.shake = Math.max(G.shake, .75); G.stop = Math.max(G.stop, 3); return true }
    S.T += DT * m.fly * force.pace
    for (const h of S.due) if (!h.done && S.T >= h.seconds) {
      h.done = true; const v = h.v; v.due--; if (h.free) continue
      if (v.guards && v.shield) { borne(v.shield, [v.shield.at[0], UP * .7, v.shield.at[2]]); continue }
      hurt(v, S.at, { last: v.due <= 0, cost: harm(KIND[S.id], o.power) * h.share }); G.shake = Math.max(G.shake, .5)
    }
    if (S.due.every((h) => h.done)) S.done = true
    return S.T < (fx[S.fx].SECONDS ?? 5.6) - .05
  }

  // ---- by hand or foot: he closes in, the filmed blow plays, the light runs along that limb ----------------------------
  const B = kind0 === 'melee' ? blowOf(fx[id], pack) : null
  function strikesBy(f, v, begin) {
    after(begin, () => {
      const [cx, cy, cz] = B.at, J = v.body.at ?? [], id1 = v.body.id, row = ['hips', 'spine', 'chest', 'neck', 'head'].map((j) => J[id1[j]]).filter(Boolean)
      // Where his body is at that height: he stands bent, belly and head are not over his feet.
      let deep = B.deep, aside = 0; for (let i = 1; i < row.length; i++) if (cy <= row[i][1] || i === row.length - 1) { const [a, b] = [row[i - 1], row[i]], q = clamp((cy - a[1]) / (b[1] - a[1]), 0, 1); deep += a[2] + (b[2] - a[2]) * q; aside = a[0] + (b[0] - a[0]) * q; break }
      const back = v.reply === 'block' ? .52 : 0, to = [v.x - cx - deep - back, v.z + aside - cz], far = Math.hypot(to[0] - f.x, to[1] - f.z), long = o.approach === 'dash' ? clamp(far / 11, .16, .55) : clamp(far / 4.2, .3, 1.4)
      set(f, o.approach === 'dash' ? 'dash' : 'walk'); f.walk = o.approach === 'dash' ? 0 : 1; f.go = { from: f.x, to: to[0], z0: f.z, z1: to[1], t: 0, long, even: o.approach !== 'dash' }
      if (v.reply === 'block') after(Math.max(0, long - .1), () => raise(v))
      after(long + .05, () => {
        f.walk = 0; set(f, 'blow', { move: B.move, pace: force.pace }); const S = conjure(id, f, { at: [f.x + B.out, UP, f.z], v, stage: 'fly', T: B.film(0), size: 1, reach: B.reach - (back ? .1 : 0), hit: v.reply === 'dodge' ? 2 : 0 }); f.act.S = S
        if (v.reply === 'dodge') after((B.hit - 5) / 30 / force.pace, () => { set(v, 'step', { way: v.n % 2 ? 1 : -1 }); v.slide = { from: v.z, to: v.z + (v.n % 2 ? 1 : -1) * 1.0, t: 0 } })
      })
    })
    return begin + .3
  }
  function blow(S, v) {
    const was = S.T; S.T += DT * B.slow * force.pace
    if (was < 1 && S.T >= 1) { S.done = true; if (v.reply === 'block' && v.shield) borne(v.shield, [v.shield.at[0], B.at[1], v.shield.at[2]]); else if (v.reply !== 'dodge') { v.due--; hurt(v, S.at, { last: true, cost: cost(S) }); G.stop = 5; if (v.act.name === 'stun') v.go = { from: v.x, to: v.x + .55 * force.blow, t: -.45, long: .34 }, v.act.long = .95, v.body.jolt(1.1) } }
    return S.T < (fx[S.fx].SECONDS ?? 3.2)
  }

  function fly(S) {
    const m = HOW(S.id), pace = force.pace
    if (S.stage === 'gone') { S.gone += DT; S.broken = S.gone * 1.3; return S.gone < .9 }
    if (S.kind === 'part') { S.T += DT * pace; if (S.holder) { S.at = hand(S.holder); S.yaw = S.holder.yaw } return S.T < (fx[S.fx].gone ?? 2) && !(S.holder && (S.holder.act.name !== 'cast' || S.holder.act.fired)) }
    if (S.kind === 'ground') return spill(S)
    if (S.kind === 'melee') return blow(S, S.v)
    if (S.kind === 'shield') {
      const w = fx[S.fx].guard; S.age = (S.age ?? 0) + DT
      if (S.stage === 'wait') { S.T = Math.min(w.ready, S.T + DT * 1.9); S.seen = S.T + .05 * Math.sin(2.2 * S.age) } else if (S.stage === 'crack') S.seen = S.T = Math.min(w.gone - .02, S.T + DT * 1.4); else { S.T += DT * 1.5; S.seen = S.T; return S.T < w.gone + 1.7 }
      return true
    }
    if (S.stage === 'cast') { const f = G.f.find((p) => p.who === S.who && p.act.name === 'cast'); if (S.off && f?.arm) { S.at = hand(f).map((x, j) => x + S.off[j]); aim(S, S.v) } S.count += DT; S.T = m.fire * Math.min(1, S.count / S.long); if (S.count >= S.long) release(S); return true }
    const v = S.v
    if (S.kind === 'ray') return ray(S, v)
    if (S.stage === 'fly') {
      S.T += DT * m.fly * pace
      if (S.miss && S.kind !== 'grasp') return S.T < m.fire + 2.2
      if (S.T < strikes(S, S.reach)) return true
      if (S.kind === 'grasp') { if (S.miss || v.act.name === 'down') { S.hit = 2; S.stage = 'spent' } else { S.stage = 'hold'; S.from = S.T; set(v, 'held'); v.slide = null; G.shake = .5 } return true }
      S.stage = 'spent'; S.spent = 0
      if (S.held) { const W = S.wall ?? v.shield; if (W && (W.stage === 'wait' || W.stage === 'crack')) borne(W, tip(S, S.reach)) } else landed(S, v)
      return true
    }
    S.T += DT * m.end
    if (S.stage === 'hold') { const t = S.T - S.from; v.y = clamp(rise(t), 0, 1.2); if (t > 2.02) { v.y = 0; S.stage = 'spent'; set(v, 'rest'); v.due = Math.min(v.due, 1); v.due--; G.bursts.push({ at: [v.x, .12, v.z], way: [0, 1, 0], born: G.time, size: 2.2 }); hurt(v, S.at, { blow: 'back', k: .4, cost: cost(S) }); G.shake = 1; G.stop = 6; spreads(S, v) } return true }
    // What stuck in a body burns away soon, for the body moves on.
    if (S.kind === 'bolt') { S.spent += DT; if (S.spent > .22) S.broken += DT * 1.6 }
    return S.T < strikes(S, S.reach) + m.after && S.broken < .95
  }
  function ray(S, v) {
    const m = HOW(id), WON = fx[S.fx].strikes(1), END = 4.3
    if (S.clash) { S.T += DT * 1.35; if (!S.met && S.T > m.fire + .5 * S.far / 17) { S.met = true; G.shake = .5 } if (S.met && S.T < WON) G.shake = Math.max(G.shake, .16); if (!S.done && S.T >= WON) { S.done = true; if (v.act.S) v.act.S = null; landed(S, v) } return S.T < 8 }
    if (S.stage === 'spent') { S.T += DT * 1.6; return S.T < 8 }
    const T1 = m.fire + S.reach / 17, struck = S.T >= T1
    S.T += DT * (struck ? m.end : m.fly) * pace_(S)
    if (S.miss) { if (S.T >= END) S.stage = 'spent'; return true }
    if (struck) {
      if (!S.bites) { S.bites = 1; S.next = S.T + .3; if (S.held) borne(v.shield, tip(S, S.reach)); else { G.bursts.push({ at: chest(v), way: [0, 1, 0], born: G.time, size: 1.2 }); if (o.spread === 'chain') { S.leapt = true; spreads(S, v) } } }
      if (S.T >= S.next && S.T < END) { S.next += .34; if (S.held) { v.body.jolt(.22); G.shake = Math.max(G.shake, .25) } else if (v.act.name !== 'down') { set(v, 'stun', { long: .5 }); v.body.jolt(.35); G.shake = Math.max(G.shake, .22) } }
      if (S.T >= END) { S.stage = 'spent'; if (!S.held) { v.due--; hurt(v, S.at, { last: v.due <= 0, cost: cost(S) }); if (!S.leapt) spreads(S, v) } }
    }
    return true
  }
  const pace_ = (S) => (S.jump ? 1.12 : 1) * force.pace

  // ---- the parts are handed out --------------------------------------------------------------------------------------
  const X = dist / 2; let kinds = 'attack', until = 0
  if (kind0 === 'shield') {
    kinds = 'guard'
    const friends = o.whom === 'group' ? o.n : o.whom === 'friend' ? 1 : 0, foe = person('foe', [X, 0, 0], Math.PI, 'slate', 1), mage = person('mage', friends === 0 ? [-X, 0, 0] : [-X - 1.1, 0, o.whom === 'friend' ? 1.35 : 0], 0, 'rust', 0), many = crowd(friends, [-X, 0, 0], o.seed, 1).map((p) => person('friend', [-2 * X - p[0], 0, p[2]], 0, 'gilt', 0))
    for (const f of [mage, ...many]) f.yaw = toward([f.x, 0, f.z], [foe.x, 0, foe.z])
    const kept = friends ? many : [mage], all = friends > 1 ? [...many, mage] : kept, wall = cover(all.map((f) => [f.x, 0, f.z]), [foe.x, 0, foe.z]), size = (friends > 1 ? wall.size : 1) * (o.power === 'strong' ? 1.15 : 1)
    after(.35, () => { const at = friends > 1 ? [wall.at[0], UP + .05 * size, wall.at[2]] : hand(kept[0]), W = conjure(id, mage, { part: friends > 1 ? 'group' : undefined, stage: 'wait', T: .1, at, yaw: friends > 1 ? wall.yaw : kept[0].yaw, size, holds: o.holds > 8 ? 99 : o.holds, behind: all }); G.wall = W; set(mage, 'guard'); mage.guards = true })
    const gap = .85, form = 'line'; let t = 1.0
    for (let k = 0; k < o.blows; k++, t += gap) after(t, () => {
      const v = kept[Math.floor(r() * kept.length)], S = conjure(BOLT, foe, { v, count: 0, long: .5, size: 1 }); set(foe, 'cast', { id: 'bolt', fired: false, S }); aim(S, v); S.gate = true
    })
    until = t + 1.6
    G.gate = (S) => { const W = G.wall; if (W && (W.stage === 'wait' || W.stage === 'crack')) { const c = Math.cos(W.yaw), s = Math.sin(W.yaw), a = [S.at[0] - W.at[0], S.at[2] - W.at[2]], d = [Math.cos(S.yaw), -Math.sin(S.yaw)], far = -(a[0] * c - a[1] * s) / (d[0] * c - d[1] * s); S.wall = W; S.held = true; S.reach = Math.max(.6, far - .42 * Math.sqrt(W.size)) } }
  } else {
    const mage = person('mage', [-X, 0, 0], 0, 'rust', 0), near1 = kind0 === 'ground' && fx[id].area({ reach: dist, power: 0 })[0], places1 = !near1 ? crowd(o.n, [X, 0, 0], o.seed) : near1.lane ? lane(o.n, -X, dist, near1.lane.half, o.seed) : circle(o.n, [-X, 0, 0], dist, near1.disc, o.seed), foes = places1.map((p) => person('foe', p, 0, 'pale', 1))
    foes.forEach((f, i) => { f.yaw = toward([f.x, 0, f.z], [mage.x, 0, mage.z]); f.reply = reply(i) })
    if (kind0 === 'ground' || kind0 === 'melee') { foes.forEach((f) => f.due++); G.aimed = new Set(foes.keys()); until = (kind0 === 'ground' ? stamps(mage, foes, .3) : strikesBy(mage, foes[0], .3)) + 1 } else {
    const shots = Math.min(o.shots, KIND[id].shots), plan = aims(o.who, o.n, o.casts, shots)
    for (const list of plan) for (const i of list) foes[i].due++
    G.aimed = new Set(plan.flat()); let t = .3
    if (o.approach !== 'stand') {
      const back = o.approach === 'behind', near = back ? Math.max(...foes.map((f) => f.x)) + 3.2 : o.approach === 'step' ? -X + Math.min(1.3, dist * .15) : Math.max(-X + dist * .3, X - 4), turned = () => { mage.yaw = back ? Math.PI : 0; for (const f of foes) f.turn = toward([f.x, 0, f.z], [mage.x, 0, mage.z]) }, flash = () => G.bursts.push({ at: chest(mage), way: [0, 1, 0], born: G.time, size: 1.8 })
      if (o.approach === 'step' || o.approach === 'dash') { const long = o.approach === 'step' ? .42 : .50; after(.2, () => { set(mage, 'dash'); mage.go = { from: mage.x, to: near, t: 0, long } }); t = .2 + long + .12 }
      else { after(.25, () => { flash(); mage.gone = true; set(mage, 'vanish') }); after(back ? .60 : .42, () => { mage.x = near; turned(); mage.gone = false; set(mage, 'rest'); flash() }); t = back ? .85 : .65 }
    }
    const begin = t
    const rest = { bolt: .75, slash: .8, king: 2.6, grasp: 2.5, ray: 2.2 }[kind0] / force.pace
    plan.forEach((list) => { t = throws(mage, foes, kind0 === 'king' ? list.slice(0, 6) : list, o.form, t) + rest })
    foes.forEach((f, i) => { if (f.reply === 'answer') after(begin, () => set(f, 'cast', { id: 'ray', fired: false })); if (f.reply === 'answer') after(begin + HOW(id).cast / force.pace, () => { if (f.act.name === 'cast') { f.act.fired = true; f.act.since = 0 } }); if (f.reply === 'block' && G.aimed.has(i) && kind0 !== 'grasp') after(begin + .25 + i * .03, () => { if (!f.shield) raise(f) }) })
    until = t
    }
  }

  if (o.arm !== 'none') G.f.find((f) => f.role === 'mage').arm = o.arm
  // The thing in the hand follows softly; where its point is, the spell leaves.
  function hold(f) {
    const A = ARMS[f.arm], a = f.act, want = a.name === 'cast' ? (a.id === 'king' ? (a.fired ? A.go : A.up) : a.fired ? (a.since > .45 && a.id === 'bolt' ? A.rest : A.go) : A.draw) : a.name === 'guard' ? A.ward : A.rest, k = 1 - Math.exp(-(a.fired ? 24 : 9) * DT)
    f.dir ??= [...A.rest]; for (let i = 0; i < 3; i++) f.dir[i] += (want[i] - f.dir[i]) * k; const l = Math.hypot(...f.dir), d = f.dir.map((x) => x / l), h = f.body.at[f.body.id[A.hand + 'Hand']], other = f.body.at[f.body.id[(A.hand === 'left' ? 'right' : 'left') + 'Hand']], c = Math.cos(f.yaw), s = Math.sin(f.yaw)
    const world = (p) => [f.x + p[2] * c - p[0] * s, p[1] + f.y, f.z - p[2] * s - p[0] * c], fist = [h[0] + (A.hand === 'left' ? .02 : -.02), h[1], h[2] + .05], out = f.arm === 'bow' ? [0, 0, 1] : d
    f.held = { at: world(fist), dir: [d[2] * c - d[0] * s, d[1], -d[2] * s - d[0] * c], pull: f.arm === 'bow' && a.name === 'cast' && !a.fired ? world([other[0], other[1], other[2] + .05]) : null }
    f.point = world(fist.map((x, i) => x + out[i] * (f.arm === 'bow' ? .30 : A.long)))
  }
  function act(f) {
    const a = f.act; a.age += DT
    if (f.go) { const s = f.go; s.t = Math.min(1, s.t + DT / s.long); const k = s.even ? s.t : 1 - (1 - Math.max(0, s.t)) ** 1.7; f.x = s.from + (s.to - s.from) * k; if (s.z1 !== undefined) f.z = s.z0 + (s.z1 - s.z0) * k; if (s.t >= 1) { f.go = null; f.walk = 0; if (a.name === 'dash' || a.name === 'walk') set(f, 'rest') } }
    if (f.turn !== undefined && f.act.name !== 'down') { const d = f.turn - f.yaw, e = Math.atan2(Math.sin(d), Math.cos(d)); f.yaw += e * Math.min(1, DT * 9); if (Math.abs(e) < .01) f.turn = undefined }
    if (f.slide) { const s = f.slide; s.t = Math.min(1, s.t + DT / .30); f.z = s.from + (s.to - s.from) * (1 - (1 - s.t) ** 2.2); if (s.t >= 1) { f.slide = null; if (a.name === 'step') set(f, 'rest') } }
    if (f.leap) { const l = f.leap; l.t += DT / l.long; f.y = l.t < 1 ? 4 * l.high * l.t * (1 - l.t) : 0; if (l.t >= 1) { f.leap = null; if (a.name === 'leap') set(f, 'rest') } }
    if (a.name === 'blow' && f.body.over) { const go = f.body.leave(), c = Math.cos(f.yaw), s = Math.sin(f.yaw); f.x += go[2] * c + go[0] * s; f.z += -go[2] * s + go[0] * c; set(f, 'rest') }
    if (a.name === 'stun' && a.age > a.long) set(f, f.guards ? 'guard' : 'rest')
    if (a.name === 'down' && f.body.lies > .45 && f.due > 0 && f.hp > 0) { const go = f.body.rise(), c = Math.cos(f.yaw), s = Math.sin(f.yaw); f.x += go[2] * c + go[0] * s; f.z += -go[2] * s + go[0] * c; set(f, 'rise') }
    if (a.name === 'rise' && a.age > .62) set(f, 'rest')
    if (a.name === 'cast' && a.fired) { a.since += DT; const S = a.S; if (S?.kind === 'ray' || a.id === 'ray') { if (S ? S.T > (S.clash ? 5.6 : 4.3) : false) { a.done = (a.done ?? 0) + DT; if (a.done > .4) set(f, 'rest') } } else if (a.id === 'grasp') { if (S.stage === 'spent') { a.done = (a.done ?? 0) + DT; if (a.done > .4) set(f, 'rest') } } else if (a.end !== false && a.since > (a.id === 'king' || kind0 === 'ground' ? .9 : .5)) set(f, 'rest') }
    f.body.step(f, G, DT); if (f.arm) hold(f)
  }
  const open = new Map()
  function step() {
    G.frame++
    G.shake = Math.max(0, G.shake - .035)
    if (G.stop > 0) { G.stop--; return }
    G.time += DT
    for (let i = 0; i < later.length; i++) if (later[i].at <= G.time) { const [x] = later.splice(i--, 1); x.run() }
    for (const f of G.f) act(f)
    G.spells = G.spells.filter((S) => { const was = S.stage, on = fly(S); if (was === 'cast' && S.stage === 'fly' && S.gate) { S.gate = false; G.gate(S) } return on })
    G.spells.push(...fresh.splice(0))
    // Charge and flight of every shot, and what the caster does.
    for (const S of G.spells) if (S.kind !== 'shield' && S.kind !== 'part' && (S.stage === 'cast' || (S.stage === 'fly' && !S.done))) { const k = S.n + S.stage; if (!open.has(k)) open.set(k, mark(S.stage === 'cast' ? 'charge' : 'flight', { id: S.id, who: S.v.n, all: S.due?.length > 1 })); open.get(k).to = G.frame }
    const m = G.f.find((f) => f.role === 'mage'), was = open.get('mage'), name = m.act.name === 'cast' ? (m.act.fired ? 'loose' : 'draw') : m.act.name === 'walk' ? 'dash' : m.act.name
    if (was?.name !== name) open.set('mage', mark('motion', { name }, G.frame, G.frame)); else was.to = G.frame
    G.bursts = G.bursts.filter((b) => G.time - b.born < .8); G.rings = G.rings.filter((b) => G.time - b.born < 1.6)
    if (G.time > until && !later.length && !G.spells.some((S) => S.kind !== 'shield' || S.stage === 'melt')) { G.rest = (G.rest ?? 0) + DT; if (G.rest > .6) G.over = true }
    if (G.time > 24) G.over = true
  }
  return { G, step, kinds }
}
