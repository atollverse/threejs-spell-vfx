// Buttons and sliders for the options of a cast. set(key, value) is called when one is chosen.
import { OPTIONS, limit, choices } from './options.js'
import { harm } from './scene.js'
const el = (tag, text, cls) => { const e = document.createElement(tag); if (text !== undefined) e.textContent = text; if (cls) e.className = cls; return e }
export function rows(box, W, k, o, keys, set) {
  box.replaceChildren()
  for (const key of keys) {
    const opt = OPTIONS.find((x) => x.key === key); if (!opt.fits(k, o) || (opt.list ? choices(opt, k).length < 2 : limit(opt, k)[1] <= limit(opt, k)[0])) continue
    const lab = el('div', undefined, 'lab'), row = (values, name) => { const seg = el('div', undefined, 'seg'); for (const v of values) { const b = el('button', name(v)); b.dataset.k = `${key}-${v}`; b.ariaPressed = String(o[key] === v); b.onclick = () => set(key, v); seg.append(b) } box.append(seg) }
    lab.append(el('span', W.keys[key])); box.append(lab)
    if (key === 'power' && k.does === 'attack') lab.append(el('output', W.harm(harm(k, o.power))))
    if (opt.list) { row(choices(opt, k), (v) => W[key][v]); continue }
    const [a, b, step = 1] = limit(opt, k), name = (v) => (key === 'holds' && v === b ? W.always : `${v}${opt.unit ?? ''}`)
    if (step === 1 && b <= 6) { row(Array.from({ length: b - a + 1 }, (_, i) => a + i), String); continue }
    const out = el('output', name(o[key])), r = el('input'); lab.append(out); Object.assign(r, { type: 'range', min: a, max: b, step, value: o[key], ariaLabel: W.keys[key] }); r.dataset.k = key; r.oninput = () => { out.textContent = name(+r.value) }; r.onchange = () => set(key, +r.value); box.append(r)
  }
}
