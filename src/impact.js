// A blow landing: a flash, a ring and sparks thrown on along the blow. A function of its age alone.
import * as T from 'three'
import { random } from './fx/shared.mjs'
export function impact() {
  const r = random(9), P = [], A = [], N = 46
  const quad = (a) => { for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]]) { P.push(x, y, 0); A.push(...a) } }
  quad([0, 0, 0, 0]); quad([1, 0, 0, 0])
  for (let i = 0; i < N; i++) quad([2 + r(), r(), r(), r()])
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('a', new T.Float32BufferAttribute(A, 4))
  const u = { age: { value: -1 }, at: { value: new T.Vector3() }, way: { value: new T.Vector3(0, 0, 1) }, size: { value: 1 } }
  const m = new T.Mesh(g, new T.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, depthTest: false, blending: T.AdditiveBlending, side: T.DoubleSide,
    vertexShader: `uniform float age, size; uniform vec3 at, way; attribute vec4 a; varying vec2 p; varying float kind, heat;
      void main(){ p = position.xy; kind = a.x; vec4 c = viewMatrix*vec4(at,1.); vec3 w = normalize(mat3(viewMatrix)*way);
        if (a.x < 1.5) { float s = a.x < .5 ? .25*(1.-exp(-age*50.)) : .05 + .30*(1.-exp(-age*16.)); heat = a.x < .5 ? .8*exp(-age*24.) : .8*exp(-age*19.); c.xy += p*s*size; }
        else { float turn = a.y*6.2832, out1 = .25+.95*a.z; vec3 s = normalize(cross(w, abs(w.y)<.9 ? vec3(0.,1.,0.) : vec3(1.,0.,0.))), q = cross(s,w), dir = normalize(w*(.35+.8*a.w) + (s*cos(turn)+q*sin(turn))*out1); float v = (2.2+4.6*a.w)*size, life = .16+.34*a.z, k = age/life;
          vec3 go = dir*v*(1.-exp(-age*7.))/7. + mat3(viewMatrix)*vec3(0.,-2.6*age*age,0.), d = normalize(dir.xy.xyx*vec3(1.,1.,0.)+1e-5); vec2 along = normalize(dir.xy+1e-5), side = vec2(-along.y,along.x);
          heat = k < 1. ? 1.6*(1.-k)*(1.-k) : 0.; c.xyz += go; c.xy += along*p.x*(.012+.05*v*exp(-age*7.)*.35) + side*p.y*.0045; }
        gl_Position = age < 0. ? vec4(2.,2.,2.,1.) : projectionMatrix*c; }`,
    fragmentShader: `varying vec2 p; varying float kind, heat;
      void main(){ float r = length(p), v; if (kind < .5) { float t = atan(p.y,p.x), ray = pow(.5+.5*cos(t*5.+1.),18.)+.7*pow(.5+.5*cos(t*7.+2.6),26.); v = (exp(-r*r*26.)*3. + ray*exp(-r*4.2)*1.5)*smoothstep(1.,.6,r); } else if (kind < 1.5) v = .8*exp(-pow((r-.86)/.045,2.)); else v = 2.2*max(0.,1.-abs(p.y))*(1.-p.x*p.x);
        gl_FragColor = vec4(mix(vec3(1.,.58,.20), vec3(1.,.90,.70), clamp(v*heat*.5,0.,1.))*v*heat*1.7, 1.); }` }))
  m.frustumCulled = false
  return { mesh: m, uniforms: u }
}
