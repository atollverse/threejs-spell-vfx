# three.js spell VFX

Six spells for three.js, drawn by code alone: no textures, no models, no build step.

[![Twin Rays: two beams of light push against each other until one breaks](media/twin-rays.webp)](https://atollverse.github.io/threejs-spell-vfx/?fx=twin-rays)

**[Try them in your browser](https://atollverse.github.io/threejs-spell-vfx/)** · **[Play the Spell Duel](https://atollverse.com/vfx/duel/)**, a small fighting game made with these spells · [atollverse.com](https://atollverse.com/vfx/)

| | |
|---|---|
| [![Sunblade](media/sunblade.webp)](https://atollverse.github.io/threejs-spell-vfx/?fx=sunblade)<br>**Sunblade**: a sword of white-hot steel, thrown by will alone | [![Rose Window](media/rose-window.webp)](https://atollverse.github.io/threejs-spell-vfx/?fx=rose-window)<br>**Rose Window**: a shield of light that takes the blow, then dissolves |
| [![Kingsblade](media/kingsblade.webp)](https://atollverse.github.io/threejs-spell-vfx/?fx=kingsblade)<br>**Kingsblade**: one sword as long as three men | [![Red Grasp](media/red-grasp.webp)](https://atollverse.github.io/threejs-spell-vfx/?fx=red-grasp)<br>**Red Grasp**: dark cords close around a body and slam it down |
| [![Crescent](media/crescent.webp)](https://atollverse.github.io/threejs-spell-vfx/?fx=crescent)<br>**Crescent**: three cuts of a sword let go, each as thin as paper | [**Try a cast**](https://atollverse.github.io/threejs-spell-vfx/cast.html): the same spells thrown by a figure at others, second by second |

## Run it

```
git clone https://github.com/atollverse/threejs-spell-vfx.git
cd threejs-spell-vfx
npx serve
```

Open the address it prints. three.js 0.187.0 comes from a CDN.

## Use a spell in your own scene

Copy the `src` folder into your project. It imports `three`, so you need `npm install three` with a bundler, or an import map as in the example below.

```js
import * as THREE from 'three'
import { Spell } from './src/spell.js'
import * as sunblade from './src/fx/sunblade.mjs'

const spell = new Spell(sunblade)
scene.add(spell)                          // your scene

spell.cast({
  from: new THREE.Vector3(-4, 1.25, 0),   // the hand
  to: new THREE.Vector3(4, 1.25, 0),      // what is struck
  onHit: () => console.log('hit')
})

// once a frame
spell.update(deltaSeconds, camera)
```

[`examples/own-scene.html`](examples/own-scene.html) is a complete page ([see it run](https://atollverse.github.io/threejs-spell-vfx/examples/own-scene.html)).

| Option of `cast` | |
|---|---|
| `target` | `'person'`, `'wall'` or `'none'`. For Twin Rays, `'person'` answers with a beam of his own |
| `power` | `true` for the empowered version. Kingsblade has none |
| `hue` | turns every colour, in radians |
| `speed` | `1.5` by default; `1` is the slow motion the spells are written in |

`spell.interrupt()` breaks a spell while it is being cast. Rose Window stands until you call `spell.block('held')` or `spell.block('broken')`.

`Spell` leaves out the layers that bend the air, because they need a second pass over the finished picture. The demo page has them; see `src/stage.js`. Timings are kept as text and turned into functions with `new Function`, so a page with a strict content security policy must allow `unsafe-eval`.

## Acting a cast out

`cast.html` ([open it](https://atollverse.github.io/threejs-spell-vfx/cast.html)) acts a cast out with people: up to three targets in turn, a shield for yourself or for a friend, a sword where the spell is cut with one, five ways of closing in, and what the other does about it. A strip of time shows every charge, flight and hit. What each spell may do is a small sheet in `src/casts.js`; allow more there and the page offers it: six targets, harm that spreads round or jumps on, a shield for a group, a staff or a bow.

`src/plan.js` is the part to take for your own game. It has no pictures and no three.js in it, only numbers, so a server can run it too:

```js
import { crowd, aims, formation, around, chain, cover } from './src/plan.js'
const people = crowd(5, [5, 0, 0])            // five places, one in front
aims('turn', people.length, 1, 7)[0]          // seven shots shared out: [0, 1, 2, 3, 4, 0, 1]
around(people[0], people, 3)                  // who stands within 3 m, and when the wave gets there
chain(0, people, 4)                           // who the harm jumps to
cover(people, [-5, 0, 0])                     // place, turn and size of one shield for all of them
```

## How it works

Every layer of a spell has two pieces of GLSL: `place`, where a point is, and `look`, its colour. Both are worked out from the time alone, with nothing remembered between frames. So a spell can be paused, slowed, played backwards or filmed frame by frame, and it looks the same on every machine.

| File | |
|---|---|
| `src/fx/*.mjs` | the spells, one file each |
| `src/fx/shared.mjs`, `src/fx/breaks.mjs` | what all spells use |
| `src/spell.js` | puts a spell into any scene |
| `src/plan.js`, `src/options.js` | who is struck, and what can be chosen |
| `src/scene.js`, `src/theatre.js` | acts a cast out, and draws it |
| `src/stage.js` | the hall of the demo: light, bent air, bloom |

## Licence

[MIT](LICENSE): use it in free or paid work, keep the notice. Twin Rays has a second licence to respect: it follows the beam clash of [Eteru ThreeJS VFX](https://github.com/SunneV/Eteru-ThreeJS-VFX) by SunneV (Apache 2.0); bloom, noise and the way layers are built follow Nightglass Afterstrike by Kevin Ngo (MIT). Details: [THIRD_PARTY.md](THIRD_PARTY.md). The name and logo of Atollverse are not part of the licence.

Made by [Atollverse](https://atollverse.com), with AI assistance. If you build something with it, open an issue and show it.
