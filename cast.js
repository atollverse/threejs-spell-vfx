// Try a cast: who it strikes, how it spreads, who a shield covers, what the caster holds. The choices are in the address, so a cast can be shared.
import { createStage } from './src/stage.js'
import { SPELLS } from './src/library.js'
import { loadMoves } from './src/motion.js'
import { createTheatre } from './src/theatre.js'
import { KIND, PAGES, ready, start, read, write, surprise } from './src/options.js'
import { rows } from './src/rows.js'
import { createTimeline } from './src/timeline.js'
import { OPT } from './src/words.js'
const $ = (id) => document.getElementById(id), q = new URLSearchParams(location.search), W = OPT[q.get('lang')] ?? OPT.en, el = (tag, text) => Object.assign(document.createElement(tag), { textContent: text ?? '' })
const list = SPELLS.filter((s) => KIND[s.id]); let entry = list.find((s) => s.id === q.get('fx')) ?? list[0], o = read(q, KIND[entry.id]), page = 'cast', time = 0, playing = true, theatre = null, bars = [], down = null
const stage = createStage($('view')); stage.view.y = .2; stage.view.x = -.23
const kind = () => KIND[entry.id], names = () => (kind().does === 'guard' ? W.guards : W.pages)
const who = (n) => { const all = theatre.now(0).who, f = all[n]; if (f.role === 'mage') return W.caster; const same = all.filter((x) => x.role === f.role); return `${f.role === 'friend' ? W.friend : W.person}${same.length > 1 ? ` ${same.indexOf(f) + 1}` : ''}` }
const text = (m) => (m.track === 'motion' ? W.acts[m.name] ?? '' : m.track === 'impact' ? (m.held ? W.held : who(m.who) + (m.out ? ` · ${W.out}` : '')) : m.track === 'charge' ? (kind().does === 'guard' ? W.guards.impact : entry.name) : `→ ${who(m.who)}`)
const line = createTimeline($('time'), W, { time: () => time, seek(t, stop) { time = t; if (stop) playing = false } })
$('pause').onclick = () => (playing = !playing)
for (const s of list) $('spell').append(Object.assign(el('option', s.name), { value: s.id }))
$('spell').onchange = (e) => { entry = list.find((s) => s.id === e.target.value); o = start(kind()); page = 'cast'; play() }

function room() { const wide = innerWidth > 820; theatre.fit(wide ? { free: [Math.max(.4, 1 - 620 / innerWidth), .74], shift: [-200 / innerWidth, .16] } : { free: [1, .45], shift: [0, .4] }) }
function panel() {
  const button = (name, on, run) => { const b = el('button', name); if (on !== null) b.ariaPressed = String(on); b.onclick = run; return b }
  $('pages').replaceChildren(...Object.entries(names()).filter(([id]) => id !== 'look').map(([id, name]) => button(name, id === page, () => { page = id; panel() })))
  $('ready').replaceChildren(...ready(kind()).map(([id, set]) => button(W.ready[id], null, () => { o = set; play() })), button(W.dice, null, () => { o = surprise(kind()); play() }))
  rows($('options'), W, kind(), o, PAGES[page], (key, v) => { o[key] = v; play() })
}
// Acts the cast out at once, then plays it.
async function play() {
  room(); theatre.cast(entry.id, o, entry.reach, 0); time = 0; playing = true
  $('name').textContent = entry.name; $('spell').value = entry.id; panel(); line.set(theatre.spans.map((m) => ({ ...m, text: text(m), many: m.track === 'impact' ? (m.held ? W.held : W.tracks.impact) : m.track === 'flight' ? W.tracks.flight : undefined })), theatre.seconds())
  bars = theatre.now(0).who.map((f, i) => ({ f, i })).filter(({ f }) => (kind().does === 'guard') !== (f.role === 'foe')).map(({ f, i }) => { const d = el('div'), n = el('output'); d.className = f.role === 'foe' ? '' : 'friend'; d.append(el('span', who(i)), n); return { d, n, i } }); $('health').replaceChildren(...bars.map((b) => b.d))
  const p = new URLSearchParams({ fx: entry.id }); if (q.get('lang')) p.set('lang', q.get('lang')); write(p, o, kind()); history.replaceState(null, '', `?${p}`)
  await theatre.warm(); $('say').hidden = true
}
const view = $('view'); view.onpointerdown = (e) => { down = [e.clientX, e.clientY]; view.setPointerCapture(e.pointerId) }; view.onpointerup = view.onpointercancel = () => (down = null)
view.onpointermove = (e) => { if (!down) return; stage.view.x += (e.clientX - down[0]) / innerWidth * 1.6; stage.view.y = Math.min(.9, Math.max(.02, stage.view.y + (e.clientY - down[1]) / innerHeight * 1.2)); down = [e.clientX, e.clientY] }
addEventListener('wheel', (e) => { if (e.target === view) stage.view.zoom = Math.min(1.6, Math.max(.45, stage.view.zoom * Math.exp(e.deltaY * .0012))) }, { passive: true })
addEventListener('resize', () => theatre?.tape.length && room())
let last = performance.now()
requestAnimationFrame(function frame(now) {
  const dt = Math.min(.1, (now - last) / 1000); last = now
  if (theatre?.tape.length && $('say').hidden) {
    if (playing) { const next = line.turn(time + dt); if (next === null) { playing = false; time = theatre.seconds() } else time = next }
    theatre.draw(time, now / 1000); line.show(time); const s = theatre.now(time); for (const b of bars) { const hp = s.who[b.i].hp; if (hp !== b.hp) { b.hp = hp; b.n.textContent = `${hp} / ${theatre.HP}`; b.d.style.setProperty('--k', hp / theatre.HP); b.d.classList.toggle('out', hp <= 0) } }
  }
  requestAnimationFrame(frame)
})
try {
  const [pack, all] = await Promise.all([loadMoves('./src/moves/'), Promise.all(list.flatMap((s) => [[s.id, s.file], ...Object.entries(s.parts ?? {}).map(([p, f]) => [`${s.id}_${p}`, f])]).map(async ([k, f]) => [k, await f()]))])
  theatre = createTheatre(stage, pack, Object.fromEntries(all)); await play()
} catch (e) { console.error(e); $('say').textContent = 'This could not be loaded.' }
globalThis.demo = { stage, get theatre() { return theatre }, at(t) { playing = false; time = t } }
