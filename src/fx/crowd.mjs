// Who else is struck. Numbers only, no pictures: the web stage, the check (tools/spell_crowd.py), Unreal and the duel use the same sums.
// A spell that strikes more than one person exports
//   area = ({ reach, power }) => [{ ...one zone }]      reach: metres from the hand to the one aimed at
//     about: 'caster' or 'target'; at: [ahead, right] metres from there (0, 0)
//     disc: radius                                      lane: { to, half }  straight ahead of the caster, `half` metres to each side
//     from: metres where it begins (0); starts: film second; speed: metres a second it runs outward (none: everywhere at once)
//     harm: share of the harm where it begins (1); edge: share at its rim (harm)
//     high: metres over the floor it still strikes, who is higher escapes (2); walls: true if a wall shelters (true)
//   area.aim: for a spell round the caster, which aims at nobody: the reach the game sets, always the same
// One cast harms a person once, by the zone that harms him most; friends of the caster are spared.
// A guard exports covers = { at, half(y), low, high }: metres it stands ahead of the caster, half its width at height y, its lowest and highest point;
// turns: degrees to either side it swings round the caster to meet the blow (whoever plays it turns it).
export const HOLE = .25                                                  // half the width of a body

export const zones = (spell, reach, power = 0) => (spell.area?.({ reach, power }) ?? []).map((z) => ({ at: [0, 0], from: 0, harm: 1, edge: z.harm ?? 1, high: 2, walls: true, ...z }))

// place: [ahead, right] metres from the caster. What each zone does there, the strongest first.
export function struck(zs, place, reach) {
  const out = []
  for (const [i, z] of zs.entries()) {
    const x = place[0] - (z.about === 'target' ? reach : 0) - z.at[0], y = place[1] - z.at[1]
    const far = z.lane ? x : Math.hypot(x, y), end = z.lane ? z.lane.to : z.disc
    if (far > end || (z.lane && (Math.abs(y) > z.lane.half + HOLE * .5 || far < z.from))) continue
    const k = Math.min(1, Math.max(0, far - z.from) / Math.max(end - z.from, .01))
    out.push({ zone: i, seconds: +(z.starts + (z.speed ? Math.max(0, far - z.from) / z.speed : 0)).toFixed(3), share: +(z.harm + (z.edge - z.harm) * k).toFixed(3) })
  }
  return out.sort((a, b) => b.share - a.share)
}

// Six people to try it on: near, far, beside, behind; the last one stands just outside.
export function places(spell, reach, power = 0) {
  const zs = zones(spell, reach, power)
  if (!zs.length) return []
  const z = zs.reduce((a, b) => ((b.disc ?? b.lane.to) * b.harm > (a.disc ?? a.lane.to) * a.harm ? b : a)), at = (a, r) => { const o = z.about === 'target' ? reach : 0; return [o + z.at[0] + Math.cos(a) * r, z.at[1] + Math.sin(a) * r] }
  if (z.lane) { const l = z.lane, mid = (z.from + l.to) / 2; return [[reach, 0], [mid, l.half * .7], [z.from + 1.3, -l.half * .5], [l.to - .4, -l.half * .8], [mid + 1, -l.half - .9], [l.to + 1.2, .3]] }
  const least = z.about === 'caster' ? z.from + 1 : 0
  return [[0, .55], [.9, .85], [-1.1, .45], [2.5, .7], [-2.4, .95]].map(([a, k]) => at(a, least + (z.disc - least) * k)).concat([at(.25, z.disc + 1.1)])
}

export const aim = (spell) => spell.area?.aim ?? spell.scenes?.person?.reach ?? 5

// The scene the stage and Unreal show it in: everybody a dummy, each struck in his own moment.
export function crowdScene(spell, power = 0) {
  const reach = aim(spell), zs = zones(spell, reach, power), home = spell.origin?.[0] ?? 0
  return { reach, struck: 'person', view: spell.scenes.person.view, stand: places(spell, reach, power).map(([x, z]) => { const h = struck(zs, [x, z], reach)[0]; return { kind: 'dummy', x: home + x, z, when: h?.seconds ?? 1e4, share: h?.share ?? 0 } }) }
}
