// Words of the cast options, the strip of time and the health list.
const EN = {
  pages: { cast: 'Cast', targets: 'Targets', impact: 'Impact', look: 'Look' }, guards: { cast: 'Shield', impact: 'Attack', look: 'Look' },
  keys: { whom: 'It protects', arm: 'In the hand', power: 'Power', approach: 'Closing in', casts: 'Casts in a row', shots: 'Shots per cast', form: 'Formation', n: 'People', who: 'Aimed at', reply: 'They answer', blow: 'When hit', spread: 'Does it spread', radius: 'Radius', jumps: 'Jumps', blows: 'Attacks coming', holds: 'Holds how many' },
  whom: { self: 'Myself', friend: 'A friend', group: 'The group' }, arm: { none: 'Bare hand', sword: 'Sword', staff: 'Staff', bow: 'Bow' }, power: { light: 'Light', normal: 'Normal', strong: 'Strong' },
  approach: { stand: 'Stand', step: 'Step', dash: 'Dash', blink: 'Blink', behind: 'Behind' }, form: { line: 'Side by side', crown: 'Crown', stream: 'Stream' }, who: { one: 'One', all: 'Everyone', turn: 'In turn' },
  reply: { take: 'Take it', block: 'Shield', dodge: 'Dodge', mix: 'Mixed', answer: 'Fire back' }, blow: { stagger: 'Stagger', back: 'Thrown back', up: 'Thrown up' }, spread: { none: 'No', around: 'Around', chain: 'Jumps on' },
  ready: { label: 'Ready casts', single: 'Single', crown: 'Crown of seven', fan: 'Five at once', bounce: 'Bounce', blast: 'Blast', three: 'Three kings', everyone: 'Everyone', clash: 'Clash', self: 'Myself', friend: 'A friend', group: 'The group', falls: 'It breaks' },
  harm: (n) => `${n} damage a hit`, always: 'Never breaks', dice: 'Surprise me', undo: 'Undo', redo: 'Redo', mist: 'Mist', soft: 'Softer light', on: 'On', off: 'Off', place: 'Test on', people: 'People', camera: 'Camera', views: { side: 'Side', behind: 'Behind', front: 'Front', above: 'Above' }, picture: 'Save picture', seed: 'Variation', reroll: 'Reroll',
  health: 'Health', person: 'Target', friend: 'Friend', caster: 'You', out: 'Out',
  tracks: { motion: 'Motion', charge: 'Charge', flight: 'Flight', impact: 'Impact' }, acts: { rest: 'Ready', dash: 'Closing in', vanish: 'Gone', blow: 'Strikes', draw: 'Draw', loose: 'Release', guard: 'Guard', stun: 'Staggers', down: 'Down', rise: 'Gets up', step: 'Dodge', held: 'Held' }, held: 'Held off',
  first: 'Back to start', prev: 'Previous event', next: 'Next event', loop: 'Loop', speed: 'Speed', a: 'Loop from here', b: 'Loop to here', phase: 'Loop this event', less: 'Zoom out', more: 'Zoom in', time: 'Timeline', seconds: 'Seconds'
}
export const OPT = { en: EN,  }
