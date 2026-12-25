// The spells of the demo page. Adding one: put its file in fx/ and add a line here.
export const SPELLS = [
  { id: 'twin-rays', name: "Twin Rays", line: "Two casters push against each other until one breaks.", reach: 10, file: () => import('./fx/twin-rays.mjs') },
  { id: 'sunblade', name: "Sunblade", line: "A sword of white-hot steel, thrown by will alone.", reach: 10, file: () => import('./fx/sunblade.mjs') },
  { id: 'crescent', name: "Crescent", line: "Three cuts of a sword let go, each as thin as paper.", reach: 10, file: () => import('./fx/crescent.mjs') },
  { id: 'rose-window', name: "Rose Window", line: "A shield of light. It takes the blow, then dissolves.", reach: 10, view: 0.46, file: () => import('./fx/rose-window.mjs') },
  { id: 'kingsblade', name: "Kingsblade", line: "One sword as long as three men.", reach: 10, file: () => import('./fx/kingsblade.mjs') },
  { id: 'red-grasp', name: "Red Grasp", line: "Dark cords close around a body and slam it down.", reach: 10, file: () => import('./fx/red-grasp.mjs') }
]
export const COLOURS = [{"id":"own","hue":0},{"id":"rose","hue":-70},{"id":"green","hue":80},{"id":"ice","hue":170},{"id":"violet","hue":235}]
