import * as THREE from 'three'
import { CURVE, LAMP_EVERY, LAMP_PHASE, boxes, type Kit } from './kit'

/** The solid things beside and on the road: lamp posts, guard rails, and the cars in a jam. */

const EDGE = /* glsl */ `
uniform float uGap, uSpread;
float edge() { return uGap + uSpread * 4.4 + 1.4; }
`

const POST_VERTEX = /* glsl */ `
${CURVE}
${EDGE}
attribute vec2 aIndex;
varying vec3 vN, vLocal;
varying float vFar, vSide;
void main() {
  float s = mod(aIndex.x * ${LAMP_EVERY}. + ${LAMP_PHASE}. - uDrive + 8., ${LAMP_EVERY * 6}.) - 8.;
  vLocal = position;
  vN = vec3(normal.x * -aIndex.y, normal.yz);
  vSide = aIndex.y;
  // The arm reaches in over the road from either side
  vec4 p = viewMatrix * vec4(road(s - position.z, vec2(aIndex.y * (edge() + .9 - position.x), position.y)), 1.);
  vFar = -p.z;
  gl_Position = projectionMatrix * p;
}
`
const POST_FRAGMENT = /* glsl */ `
uniform float uGround, uGlow, uPosts;
varying vec3 vN, vLocal;
varying float vFar, vSide;
void main() {
  float near = exp(-pow(max(9.3 - vLocal.y, 0.) * .42, 1.2));
  vec3 c = vec3(.030, .020, .016);
  c += vec3(1., .55, .22) * (near * .55 + .05) * (.35 + .65 * max(-vN.y, abs(vN.x) * .6)) * uGround;
  // Traffic lights the foot of the post
  vec3 passing = vSide < 0. ? vec3(1., .16, .06) : vec3(1., .74, .46);
  c += passing * exp(-vLocal.y * .55) * max(vN.x * -vSide, 0.) * .5 * uGlow;
  float haze = 1. - exp(-vFar * .010);
  c = mix(c, vec3(.17, .065, .026) * uGround, haze * .8);
  gl_FragColor = vec4(c, smoothstep(10., 17., vFar) * uPosts);
  // What cannot be seen must not hide what is behind it
  if (gl_FragColor.a < .02) discard;
}
`

const RAIL_VERTEX = /* glsl */ `
${CURVE}
${EDGE}
attribute float aSide;
varying float vFar, vAhead, vUp, vSide;
void main() {
  float s = position.y * position.y * 150. - 6.;
  vAhead = s;
  vUp = position.x;
  vSide = aSide;
  // The folded steel of a crash barrier
  float fold = .07 * cos(position.x * 12.566);
  vec4 p = viewMatrix * vec4(road(s, vec2(aSide * (edge() + .25 + fold), .48 + position.x * .36)), 1.);
  vFar = -p.z;
  gl_Position = projectionMatrix * p;
}
`
const RAIL_FRAGMENT = /* glsl */ `
uniform float uDrive, uTravel, uGround, uGlow, uCount;
varying float vFar, vAhead, vUp, vSide;
void main() {
  float d = vAhead + uDrive;
  float shine = .35 + .65 * pow(.5 + .5 * sin(vUp * 12.566 + .9), 2.);
  // Light slides along the steel as cars go by
  float run = vAhead - uTravel * -vSide * -1.;
  float slide = pow(.5 + .5 * sin(run * .11), 6.) + .7 * pow(.5 + .5 * sin(run * .047 + 1.7), 10.);
  vec3 passing = vSide < 0. ? vec3(1., .10, .045) : vec3(1., .66, .36);
  float lamp = (fract((d - ${LAMP_PHASE}.) / ${LAMP_EVERY}. + .5) - .5) * ${LAMP_EVERY}.;
  vec3 c = vec3(.020, .013, .011);
  c += passing * (.10 + slide * .5) * shine * uGlow * min(1., uCount * 2.);
  c += vec3(1., .52, .2) * exp(-lamp * lamp / 60.) * .30 * shine * uGround;
  // A reflector every four metres
  float at = abs(fract(d / 4.) - .5) * 4.;
  float px = max(fwidth(d), .02);
  float dot_ = smoothstep(.09 + px, .09, at) * smoothstep(.2, .12, abs(vUp - .5)) * smoothstep(70., 14., vFar);
  c += (vSide < 0. ? vec3(1., .25, .1) : vec3(1., .8, .5)) * dot_ * uGround * 1.2;
  gl_FragColor = vec4(c, exp(-vFar * .016) * smoothstep(2., 6., vFar));
}
`

/** Cars stand nose to tail in every lane. They hold their place on the road while the camera passes. */
const ROWS = 17
const QUEUE = 7.6
const CAR = /* glsl */ `
${CURVE}
attribute vec4 aCar;
uniform float uGap, uSpread, uCrawl, uJam, uCut;
float standing() { return mod(aCar.x - uDrive + aCar.z * uCrawl, ${ROWS * QUEUE}) - 9.; }
float lane() { return -aCar.z * (uGap + aCar.y * uSpread); }
float lit(float s) { return smoothstep(.3, .9, uJam) * (1. - uCut * smoothstep(-1.5, 1.5, s - 30. + aCar.w * 3.) * step(0., aCar.z)); }
`
const CAR_VERTEX = /* glsl */ `
${CAR}
varying vec3 vN, vLocal, vEye;
varying float vFar, vLit, vPaint, vDir;
void main() {
  float s = standing();
  vLocal = position;
  vDir = aCar.z;
  vPaint = aCar.w;
  // Outbound cars show their backs, oncoming ones their faces
  float along = aCar.z > 0. ? 4.4 - position.z : position.z;
  vN = vec3(normal.x, normal.y, aCar.z > 0. ? normal.z : -normal.z);
  vec3 w = road(s + along, vec2(lane() + position.x, position.y));
  vec4 p = viewMatrix * vec4(w, 1.);
  vEye = cameraPosition - w;
  vFar = -p.z;
  vLit = lit(s);
  gl_Position = projectionMatrix * p;
}
`
const CAR_FRAGMENT = /* glsl */ `
uniform float uGround, uJam;
varying vec3 vN, vLocal, vEye;
varying float vFar, vLit, vPaint, vDir;
void main() {
  vec3 n = normalize(vN);
  if (!gl_FrontFacing) n = -n;
  vec3 eye = normalize(vEye);
  float rim = pow(1. - abs(dot(n, eye)), 3.);
  float side = step(.5, abs(n.x));
  float glass = step(.96, vLocal.y) * step(vLocal.y, 1.38) * step(1.2, vLocal.z) * step(vLocal.z, 3.95);
  // Pillars between the windows
  glass *= 1. - side * step(abs(vLocal.z - 2.55), .06);
  float tyre = step(vLocal.y, .33);
  vec3 paint = vPaint < .34 ? vec3(.62, .58, .54) : vPaint < .5 ? vec3(.40, .05, .035) : vPaint < .8 ? vec3(.10, .09, .09) : vec3(.26, .25, .25);
  paint = mix(paint, vec3(.035, .028, .028), glass);
  paint = mix(paint, vec3(.012), tyre);
  // Lamps above, the car behind, and its own lights bouncing off the road
  vec3 light = vec3(1., .56, .26) * (pow(max(n.y, 0.), 1.5) * .85 + .10);
  light += (vDir > 0. ? vec3(1., .16, .06) : vec3(1., .74, .48)) * max(n.z, 0.) * exp(-max(vLocal.y - .6, 0.) * 1.4) * 1.05;
  light += vec3(1., .2, .08) * max(n.x, 0.) * .34 + vec3(1., .7, .42) * max(-n.x, 0.) * .34;
  vec3 c = paint * light * uGround + rim * vec3(1., .5, .22) * (.10 + glass * .22) * uGround;
  // The sky glow slides over the glass, and a crease catches the light along the doors
  c += vec3(1., .46, .18) * glass * (.05 + .22 * smoothstep(1., 1.4, vLocal.y)) * uGround;
  c += vec3(1., .6, .32) * side * smoothstep(.03, .0, abs(vLocal.y - .9)) * .30 * uGround;
  c *= mix(1., .25, side * smoothstep(.40, .34, length(vec2(min(abs(vLocal.z - .85), abs(vLocal.z - 3.5)), vLocal.y - .32))));
  float x = abs(vLocal.x);
  // Number plate
  float plate = step(x, .26) * smoothstep(.02, .01, abs(vLocal.y - .52) - .055) * step(.5, abs(n.z)) * (vDir > 0. ? step(4.2, vLocal.z) : step(vLocal.z, .2));
  c = mix(c, vec3(.50, .40, .28) * uGround, plate * .8);
  float back = step(4.25, vLocal.z) * step(.68, vLocal.y) * step(vLocal.y, .86);
  float front = step(vLocal.z, .3) * step(.56, vLocal.y) * step(vLocal.y, .73) * step(.46, x);
  if (vDir > 0.) c = mix(c, mix(vec3(.75, .02, .015), vec3(1., .30, .16), step(.5, x)), back * step(.4, x) * vLit);
  else c = mix(c, vec3(1., .93, .8), front * vLit);
  c = mix(c, vec3(.16, .06, .025) * uGround, (1. - exp(-vFar * .012)) * .8);
  gl_FragColor = vec4(c, smoothstep(.25, .8, uJam) * smoothstep(3., 9., vFar) * smoothstep(125., 90., vFar));
  // What cannot be seen must not hide what is behind it
  if (gl_FragColor.a < .02) discard;
}
`
const GLOW_VERTEX = /* glsl */ `
${CAR}
attribute float aEnd;
uniform float uMirror;
varying vec2 vUv;
varying float vAlpha, vDir;
void main() {
  float s = standing();
  float tall = aCar.z > 0. ? .77 : .65;
  vec4 p = viewMatrix * vec4(road(s - .06, vec2(lane() + aEnd * .64, tall * uMirror)), 1.);
  float far = max(-p.z, .1);
  vec2 size = aCar.z > 0. ? vec2(1.5, 1.1) : vec2(2., 1.6);
  // On the wet road the reflection is drawn out towards the camera
  if (uMirror < 0.) size *= vec2(.55, 2.6);
  p.xy += position.xy * size * clamp(far * .035, .8, 1.8);
  vUv = position.xy;
  vDir = aCar.z;
  vAlpha = lit(s) * exp(-far * .014) * smoothstep(3., 9., far) * smoothstep(125., 80., far) * (uMirror < 0. ? .45 : 1.);
  gl_Position = projectionMatrix * p;
}
`
const GLOW_FRAGMENT = /* glsl */ `
varying vec2 vUv;
varying float vAlpha, vDir;
void main() {
  float r = length(vUv);
  float g = exp(-r * r * 60.) * 1.1 + exp(-r * 5.) * .8 + exp(-abs(vUv.y) * 45.) * exp(-abs(vUv.x) * 4.) * .3;
  vec3 c = vDir > 0. ? mix(vec3(1., .05, .03), vec3(1., .42, .25), exp(-r * r * 90.)) : mix(vec3(1., .66, .34), vec3(1., .96, .88), exp(-r * r * 40.));
  gl_FragColor = vec4(c * g * vAlpha * smoothstep(1., .55, r) * (vDir > 0. ? .9 : .75), 1.);
}
`

/** A saloon car from its side view, pulled in towards the roof. Nose at z = 0. */
function saloon() {
  const line = [[0, 0.3], [0, 0.68], [0.18, 0.78], [1.2, 0.95], [2.0, 1.42], [3.15, 1.45], [3.85, 1.04], [4.3, 1.0], [4.4, 0.88], [4.4, 0.32]]
  const half = (y: number) => (y > 0.95 ? 0.86 - (y - 0.95) * 0.44 : 0.86)
  const spots: number[] = []
  const put = (...p: number[][]) => p.forEach(([x, y, z]) => spots.push(x, y, z))
  line.forEach(([z, y], i) => {
    const [z2, y2] = line[(i + 1) % line.length]
    const a = half(y), b = half(y2)
    put([-a, y, z], [a, y, z], [b, y2, z2], [-a, y, z], [b, y2, z2], [-b, y2, z2])
  })
  const faces = THREE.ShapeUtils.triangulateShape(line.map(([z, y]) => new THREE.Vector2(z, y)), [])
  for (const side of [-1, 1]) for (const face of faces) put(...face.map((i) => [side * half(line[i][1]), line[i][1], line[i][0]]))
  for (const x of [-0.72, 0.72]) for (const z of [0.85, 3.5]) {
    const wheel = new THREE.CylinderGeometry(0.32, 0.32, 0.24, 14).rotateZ(Math.PI / 2).translate(x, 0.32, z).toNonIndexed()
    spots.push(...wheel.attributes.position.array)
  }
  const shape = new THREE.InstancedBufferGeometry()
  shape.setAttribute('position', new THREE.Float32BufferAttribute(spots, 3))
  shape.computeVertexNormals()
  return shape
}

export function addRoadside({ keep, shader, add, light }: Kit) {
  const solid = { transparent: true, side: THREE.DoubleSide }

  const posts = keep(boxes(THREE, [
    [0.2, 9.2, 0.2, 0, 4.6, 0], [0.42, 0.7, 0.42, 0, 0.35, 0],
    [2.4, 0.11, 0.13, 1.2, 9.3, 0], [0.95, 0.13, 0.34, 2.55, 9.27, 0],
  ]))
  posts.setAttribute('aIndex', new THREE.InstancedBufferAttribute(new Float32Array(Array.from({ length: 12 }, (_, i) => [i >> 1, i % 2 ? 1 : -1]).flat()), 2))
  posts.instanceCount = 12
  add(posts, shader(POST_VERTEX, POST_FRAGMENT, solid), 4)

  const strip = new THREE.PlaneGeometry(1, 1, 8, 110).translate(0.5, 0.5, 0)
  const rail = keep(new THREE.InstancedBufferGeometry())
  rail.index = strip.index
  rail.setAttribute('position', strip.attributes.position)
  rail.setAttribute('aSide', new THREE.InstancedBufferAttribute(new Float32Array([-1, 1]), 1))
  rail.instanceCount = 2
  add(rail, shader(RAIL_VERTEX, RAIL_FRAGMENT, solid), 4)

  // Cars: four lanes each way
  const cars: number[] = []
  let seed = 11
  const random = () => ((seed = (seed * 16807) % 2147483647) / 2147483647)
  for (const dir of [1, -1]) for (let l = 0; l < 4; l++) for (let r = 0; r < ROWS; r++) {
    if (random() < 0.1) continue
    cars.push(r * QUEUE + random() * 2.2, l + 0.5 + (random() - 0.5) * 0.12, dir, random())
  }
  const car = keep(saloon())
  car.setAttribute('aCar', new THREE.InstancedBufferAttribute(new Float32Array(cars), 4))
  car.instanceCount = cars.length / 4
  const meshes = [add(car, shader(CAR_VERTEX, CAR_FRAGMENT, solid), 4)]

  const quad = new THREE.PlaneGeometry(2, 2)
  const glow = keep(new THREE.InstancedBufferGeometry())
  glow.index = quad.index
  glow.setAttribute('position', quad.attributes.position)
  const both: number[] = [], ends: number[] = []
  for (let i = 0; i < cars.length; i += 4) for (const end of [-1, 1]) { both.push(...cars.slice(i, i + 4)); ends.push(end) }
  glow.setAttribute('aCar', new THREE.InstancedBufferAttribute(new Float32Array(both), 4))
  glow.setAttribute('aEnd', new THREE.InstancedBufferAttribute(new Float32Array(ends), 1))
  glow.instanceCount = ends.length
  meshes.push(add(glow, shader(GLOW_VERTEX, GLOW_FRAGMENT, { ...light, depthTest: false }, { uMirror: { value: -1 } }), 2))
  meshes.push(add(glow, shader(GLOW_VERTEX, GLOW_FRAGMENT, light, { uMirror: { value: 1 } }), 6))

  return {
    /** Cars are only there when traffic has stopped; moving, they are trails. */
    show(jam: number) { for (const m of meshes) m.visible = jam > 0.2 },
  }
}
