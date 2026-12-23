// Puts a spell into your own three.js scene. The spells themselves are in ./fx; how they look at any moment depends on one clock, `time`.
//   const spell = new Spell(sunblade); scene.add(spell)
//   spell.cast({ from, to })                  two THREE.Vector3: the hand, and what is struck
//   spell.update(seconds, camera)             once a frame
import * as T from 'three'
import { build, hue, formula } from './stage.js'
import { clocks, pieces, NEVER, HOW } from './fx/breaks.mjs'
import { random, mesh, put, card } from './fx/shared.mjs'
const TARGET = { person: 0, wall: 1, none: 2 }, UP = new T.Vector3(0, 1, 0), SIDE = new T.Vector3(0, 0, 1)

export class Spell extends T.Group {
  // light: also a THREE.PointLight that burns with the spell, for the things around it.
  constructor(spell, { light = true } = {}) {
    super()
    const v = (value) => ({ value })
    this.spell = spell; this.size = spell.size ?? 1; this.time = 0; this.playing = false; this.clock = clocks(spell); this.back = new T.Matrix4()
    this.uniforms = { uTime: v(0), uPower: v(0), uReach: v(3), uHit: v(0), uBroken: v(0), uLean: v(0), uEye: v(new T.Vector3()), uPose: v(new T.Matrix4()), uDown: v(new T.Vector3(0, -1, 0)), uNormal: v(new T.Vector3(-1, 0, 0)), uRes: v(new T.Vector2(1, 1)), uHue: v(new T.Matrix3()), uHueB: v(new T.Matrix3()) }
    // The layers that bend the air need a second pass over the finished picture; stage.js has it, an ordinary scene does not.
    for (const layer of [...spell.layers, ...pieces(spell, { random, mesh, put, card })]) {
      if (layer.blend === 'air') continue
      const m = build(layer, spell, this.uniforms), end = m.material.fragmentShader.lastIndexOf('}')
      m.material.fragmentShader = m.material.fragmentShader.slice(0, end) + '\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}'
      this.add(m)
    }
    if (light) { this.lamp = new T.PointLight(0xffffff, 0, 14, 1.6); this.add(this.lamp); this.glow = [formula('T,R,H', spell.lamp.strength), formula('T,R,H', spell.lamp.x)] }
    this.visible = false
  }
  // target: 'person', 'wall' or 'none'. Twin Rays: 'person' answers with a ray of his own, 'wall' does not. hue: radians. speed: 1 is the slow motion the spells are written in.
  cast({ from, to, target = 'person', power = false, hue: turn = 0, speed = 1.5, onHit } = {}) {
    const u = this.uniforms, [hx, hy] = this.spell.origin, x = to.clone().sub(from), far = x.length(); x.normalize()
    if (!far) return this
    const z = x.clone().cross(Math.abs(x.y) > .999 ? SIDE : UP).normalize(), y = z.clone().cross(x), turned = new T.Matrix4().makeBasis(x, y, z)
    u.uPose.value.copy(turned).setPosition(from).multiply(new T.Matrix4().makeScale(this.size, this.size, this.size)).multiply(new T.Matrix4().makeTranslation(-hx, -hy, 0))
    this.back.copy(u.uPose.value).invert(); u.uDown.value.set(0, -1, 0).transformDirection(turned.clone().transpose())
    u.uReach.value = far / this.size; u.uHit.value = TARGET[target]; u.uPower.value = power ? 1 : 0; u.uHue.value.copy(hue(turn))
    Object.assign(this, { time: 0, speed, onHit, from: from.clone(), way: x, cut: NEVER, blow: NEVER, how: 'held', playing: true, visible: true })
    this.lamp?.color.setRGB(...new T.Vector3(...this.spell.lamp.color).applyMatrix3(u.uHue.value).max(new T.Vector3()).toArray())
    return this
  }
  // Seconds of its own clock until it lands. Rose Window strikes nobody.
  get lands() { return this.spell.guard ? Infinity : this.spell.strikes(this.uniforms.uReach.value) }
  get ends() { return this.spell.guard ? (this.blow === NEVER ? (this.cut === NEVER ? Infinity : this.cut + 1) : this.blow + 3) : Math.min(this.spell.SECONDS, this.lands + 2.6) }
  // The caster was struck: the spell breaks, if it can.
  interrupt() { if (this.cut === NEVER) this.cut = this.time }
  // Rose Window takes a blow: 'held' or 'broken'.
  block(how = 'held') { this.blow = this.time; this.how = how }
  update(seconds, camera) {
    if (!this.playing) return
    // The first frame of a new spell can take long (its shaders are being built); it must not swallow the spell.
    const u = this.uniforms, was = this.time; this.time += Math.min(seconds, .1) * this.speed
    if (was < this.lands && this.time >= this.lands && this.cut === NEVER) this.onHit?.()
    if (this.time >= this.ends) { this.playing = this.visible = false; if (this.lamp) this.lamp.intensity = 0; return }
    const args = [this.time, this.cut, u.uReach.value, this.blow, HOW[this.how] ?? 1], run = (text) => formula('T,C,R,B,K', text)(...args)
    u.uTime.value = this.clock ? run(this.clock.clock) : this.time; u.uBroken.value = this.clock ? run(this.clock.broken) : 0
    u.uEye.value.copy(camera.getWorldPosition(u.uEye.value)).applyMatrix4(this.back)
    if (this.lamp) { const R = u.uReach.value, H = u.uHit.value, t = u.uTime.value; this.lamp.intensity = Math.max(0, this.glow[0](t, R, H)) * 2 * Math.max(0, 1 - Math.abs(u.uBroken.value) * 3); this.lamp.position.copy(this.from).addScaledVector(this.way, this.glow[1](t, R, H) * this.size) }
  }
  dispose() { this.children.forEach((c) => { c.geometry?.dispose(); c.material?.dispose() }); this.lamp?.dispose?.(); this.removeFromParent() }
}
