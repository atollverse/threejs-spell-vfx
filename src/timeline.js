// The strip of time under the stage: four tracks read from what was acted out, a needle to drag, loops between any two moments.
const TRACKS = ['motion', 'charge', 'flight', 'impact'], ICON = { first: 'M4 3v10M13 3 6 8l7 5z', prev: 'M11 3 5 8l6 5', next: 'M5 3l6 5-6 5', loop: 'M3 7V5h9l-2-2M13 9v2H4l2 2' }
export function createTimeline(box, W, on) {
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e }
  const button = (key, label, run) => { const b = el('button'); b.ariaLabel = b.title = W[key]; if (ICON[key]) b.innerHTML = `<svg viewBox="0 0 16 16" aria-hidden="true"><path d="${ICON[key]}"/></svg>`; else b.textContent = label; b.onclick = run; return b }
  const bar = box.querySelector('.play'), clock = el('output', 'clock'), what = el('span', 'what'), view = el('div', 'lanes'), wide = el('div', 'wide'), ruler = el('div', 'ruler'), needle = el('i', 'needle'), part = el('i', 'part'), names = el('div', 'names'), rows = TRACKS.map((t) => el('div', `lane ${t}`))
  let spans = [], long = 1, zoom = 1, from = null, to = null, loop = true, last = -1
  const cuts = () => [...new Set([0, ...spans.map((s) => +s.from.toFixed(3))])].sort((a, b) => a - b)
  const loopB = button('loop', '', () => { loop = !loop; loopB.setAttribute('aria-pressed', loop) }); loopB.setAttribute('aria-pressed', true)
  const mark = () => { aB.setAttribute('aria-pressed', from !== null); bB.setAttribute('aria-pressed', to !== null); part.hidden = from === null && to === null; const a = from ?? 0, b = to ?? long; part.style.left = `${a / long * 100}%`; part.style.width = `${(b - a) / long * 100}%` }
  const aB = button('a', 'A', () => { from = from === null ? on.time() : null; if (from !== null && to !== null && to <= from + .05) to = null; mark() }), bB = button('b', 'B', () => { to = to === null ? on.time() : null; if (from !== null && to !== null && to <= from + .05) from = null; mark() })
  const phB = button('phase', W.phase, () => { if (phB.ariaPressed === 'true') { from = to = null } else { const s = now(on.time()) ?? spans[0]; if (s) { from = s.from; to = Math.max(s.to, s.from + .2) } } phB.ariaPressed = String(from !== null); mark() })
  const size = (k) => { zoom = Math.min(6, Math.max(1, zoom * k)); wide.style.width = `${zoom * 100}%`; rule() }
  bar.prepend(button('first', '', () => on.seek(from ?? 0)), button('prev', '', () => on.seek(cuts().filter((c) => c < on.time() - .06).at(-1) ?? 0, true)))
  bar.append(button('next', '', () => on.seek(cuts().find((c) => c > on.time() + .02) ?? 0, true)), loopB, clock, what, Object.assign(el('span', 'more'), {}))
  bar.lastChild.append(aB, bB, phB, button('less', '−', () => size(1 / 1.5)), button('more', '+', () => size(1.5)))
  for (const t of TRACKS) names.append(el('span', t, W.tracks[t])); names.prepend(el('span', '', W.seconds))
  wide.append(ruler, ...rows, part, needle); view.append(wide); const tracks = el('div', 'tracks'); tracks.append(names, view); box.append(tracks)
  // The thing going on right now: the latest that began and is not over.
  const now = (t) => { let best = null; for (const s of spans) if (s.from <= t && s.to >= t && s.track !== 'motion' && (!best || s.from >= best.from)) best = s; return best ?? spans.find((s) => s.track === 'motion' && s.from <= t && s.to >= t) }
  function rule() { for (const b of wide.querySelectorAll('.lane b')) b.classList.toggle('tight', b.offsetWidth < 44); ruler.replaceChildren(); const px = view.clientWidth * zoom || 600, step = [.1, .2, .5, 1, 2, 5].find((s) => s / long * px > 46) ?? 5; for (let t = 0; t < long; t += step) { const m = el('span', '', t.toFixed(step < 1 ? 1 : 0)); m.style.left = `${t / long * 100}%`; ruler.append(m) } }
  const at = (e) => { const r = wide.getBoundingClientRect(); return Math.min(long, Math.max(0, (e.clientX - r.left) / r.width * long)) }
  wide.onpointerdown = (e) => { wide.setPointerCapture(e.pointerId); on.seek(at(e), true) }; wide.onpointermove = (e) => { if (e.buttons) on.seek(at(e), true) }
  addEventListener('resize', rule)
  return {
    // marks: { track, from, to, text }. Things that overlap on one track become one block with a count.
    set(marks, seconds) {
      long = seconds; from = to = null; phB.ariaPressed = 'false'; spans = []
      for (const t of TRACKS) { let open = null; for (const m of marks.filter((x) => x.track === t).sort((a, b) => a.from - b.from)) { if (open && t !== 'motion' && m.from < open.to - .02 && (t !== 'impact' || m.from < open.from + .5)) { open.to = Math.max(open.to, m.to); open.n++; open.cost += m.cost ?? 0; open.one &&= open.text === m.text } else spans.push((open = { ...m, n: 1, one: true, cost: m.cost ?? 0 })) } }
      TRACKS.forEach((t, i) => { rows[i].replaceChildren(); let free = 0; const own = spans.filter((s) => s.track === t); own.forEach((s, k) => { const b = el('b'), end = Math.min(s.to, own[k + 1]?.from ?? long, long); s.say = (s.one || !s.many ? s.text : s.many) + (s.n > 1 ? ` ×${s.n}` : '') + (s.cost ? ` −${s.cost}` : ''); b.textContent = b.title = s.say; b.style.left = `${s.from / long * 100}%`; b.style.width = `${Math.max(.4, (end - s.from) / long * 100)}%`; rows[i].append(b); free = end }) })
      mark(); rule(); last = -1
    },
    // Where to go on when the needle is past the end of the loop.
    turn(t) { const b = to ?? long; return t < b ? t : loop ? from ?? 0 : null },
    show(t) { needle.style.left = `${Math.min(1, t / long) * 100}%`; const k = Math.floor(t * 20); if (k === last) return; last = k; clock.textContent = `${t.toFixed(2)} / ${long.toFixed(2)} s`; what.textContent = now(t)?.say ?? ''; if (zoom > 1) { const x = t / long * wide.clientWidth; if (x < view.scrollLeft || x > view.scrollLeft + view.clientWidth - 30) view.scrollLeft = x - 40 } }
  }
}
