// The demo page: one spell in the hall, seen from all sides.
import { createStage } from './src/stage.js'
import { SPELLS, COLOURS } from './src/library.js'
const $ = (id) => document.getElementById(id), q = new URLSearchParams(location.search), REPO = 'https://github.com/atollverse/threejs-spell-vfx'
let stage, spell = null, entry = SPELLS.find((s) => s.id === q.get('fx')) ?? SPELLS[0], time = 0, speed = 1, turn = 0
const o = { power: false, reach: entry.reach, target: 'person', hue: 0 }
try { stage = createStage($('view')) } catch (e) { $('say').textContent = 'This page needs WebGL 2.'; throw e }
document.body.classList.toggle('bare', q.has('bare'))

const make = (box, text, act) => { const b = document.createElement('button'); b.textContent = text; b.onclick = act; $(box).append(b); return b }
const buttons = SPELLS.map((s) => make('spells', s.name, () => pick(s)))
const SWATCH = { own: 'linear-gradient(135deg,#fff3c9,#e39a2e)', rose: '#ff5ba0', green: '#58d98a', ice: '#58a8ff', violet: '#a974ff' }
const swatches = COLOURS.map((c) => { const b = make('colours', '', () => { turn = c.hue; o.hue = c.hue * Math.PI / 180; show() }); b.className = 'sw'; b.style.background = SWATCH[c.id]; b.ariaLabel = `Colour: ${c.id}`; return b })
$('reach').oninput = (e) => { o.reach = +e.target.value; show() }
$('speed').oninput = (e) => { speed = +e.target.value; show() }
$('power').onclick = () => { o.power = !o.power; time = 0; show() }

function show() {
  if (!spell) return     // still loading
  const wide = innerWidth > 820; stage.set(entry.id, spell, { ...o, free: q.has('bare') ? [1, 1] : wide ? [.96, .74] : [1, .6], shift: q.has('bare') ? [0, 0] : [0, wide ? .06 : .04] })
  $('name').textContent = entry.name; $('line').textContent = entry.line; $('source').href = `${REPO}/blob/main/src/fx/${entry.id}.mjs`
  const lo = Math.max(spell.range.min, 2.5), hi = Math.min(16, Math.max(spell.range.max, entry.reach)); Object.assign($('reach'), { min: lo, max: hi, value: o.reach })
  $('far').textContent = `${o.reach.toFixed(1)} m`; $('fast').textContent = `${speed.toFixed(2)}×`; $('power').hidden = !spell.has.power; $('power').ariaPressed = o.power
  buttons.forEach((b, i) => (b.ariaPressed = SPELLS[i] === entry)); swatches.forEach((b, i) => (b.ariaPressed = COLOURS[i].hue === turn))
}
async function pick(s) {
  entry = s; $('say').hidden = false; const m = await s.file(); if (entry !== s) return
  spell = m; o.reach = s.reach; if (!m.has.power) o.power = false; stage.view.x = innerWidth < innerHeight ? .78 : s.view ?? .4; time = 0; show(); await stage.warm(); if (entry !== s) return
  $('say').hidden = true; if (!q.has('bare')) history.replaceState(null, '', `?fx=${s.id}`)
}

let from = null
$('view').onpointerdown = (e) => { from = [e.clientX, e.clientY, 0]; $('view').setPointerCapture(e.pointerId) }
$('view').onpointermove = (e) => { if (!from) return; const x = e.clientX - from[0], y = e.clientY - from[1]; from = [e.clientX, e.clientY, from[2] + Math.abs(x) + Math.abs(y)]; stage.view.x = Math.min(1, Math.max(-1, stage.view.x + x / innerWidth * 1.6)); stage.view.y = Math.min(.9, Math.max(.02, stage.view.y + y / innerHeight * 1.2)) }
$('view').onpointerup = () => { if (from && from[2] < 8) time = 0; from = null }
$('view').onpointercancel = () => (from = null)
addEventListener('wheel', (e) => (stage.view.zoom = Math.min(1.6, Math.max(.45, stage.view.zoom * Math.exp(e.deltaY * .0012)))), { passive: true })
addEventListener('resize', () => spell && show())

let last = performance.now(), hold = false
requestAnimationFrame(function frame(now) {
  const dt = Math.min(.1, (now - last) / 1000); last = now
  if (spell && !hold) { time += dt * 1.5 * speed; if (time > stage.seconds() + .5) time = 0; stage.draw(Math.max(.001, time), now / 1000) }
  requestAnimationFrame(frame)
})
pick(entry).catch((e) => { console.error(e); $('say').textContent = 'The spell could not be loaded.' })
// To stop at a moment from the console: demo.at(2.5)
globalThis.demo = { stage, at(t) { hold = true; stage.draw(t, t) } }
