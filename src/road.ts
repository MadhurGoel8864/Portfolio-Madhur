import * as THREE from 'three'
import { addCity, type Building, type Board } from './city'
import { CURVE, LAMP_EVERY, LAMP_PHASE, RANGE, type Kit } from './kit'
import { addRoadside } from './roadside'
import { createRunner, type Place, type Runner } from './runner'

/**
 * One road at night, seen as a long exposure. Everything on it (the light trails, the lamps, the
 * painted words, the standing letters) follows the same curve, so a section only has to say where
 * the camera is and how the traffic behaves.
 */

export type Pose = {
  /** Camera: metres across the road, metres up, then the way it faces, in radians. */
  x: number; y: number; pitch: number; yaw: number; roll: number; fov: number
  /** The road: how hard it curves, how much it snakes, how much it climbs. */
  bend: number; wave: number; hill: number
  /** The traffic: empty middle, spread of the lanes, share of cars, speed, length of the trails. */
  gap: number; spread: number; count: number; speed: number; length: number
  /** Brightness of the trails, and of the road and lamps. */
  glow: number; ground: number
  /** Lamp posts, 0 where they would stand in front of the page. */
  posts: number
}
export type Decal = { lines: string[]; at: number; width: number; depth: number; standing?: boolean; x?: number; lift?: number; turn?: number }

const TRAIL_VERTEX = /* glsl */ `
${CURVE}
attribute vec2 aLane;
attribute vec4 aRand;
attribute float aDir;
uniform float uTravel, uGap, uSpread, uCount, uLength, uJam, uCut, uPixel, uMirror, uExposure;
uniform vec3 uPointer;
varying float vAcross, vAlong, vAlpha, vKind, vHeat;

vec3 at(float s) {
  float side = aDir > 0. ? -1. : 1.;
  vec2 lane = vec2(side * (uGap + aLane.x * uSpread) + aRand.w * 1.1, aLane.y);
  lane.x += sin(s * .05 + aRand.x * 40.) * .35;
  vec3 p = road(s, lane);
  p.y *= uMirror;
  return (viewMatrix * vec4(p, 1.)).xyz;
}

void main() {
  float len = uLength * (.35 + aRand.y * 1.3) * mix(1., .1, uJam) * uExposure + .4;
  float span = ${RANGE}. + len + 14.;
  float speed = .55 + aRand.z * .9;
  float head = mod(aRand.x * span + uTravel * speed * aDir, span) - (aDir > 0. ? 14. : len + 14.);
  float t = position.x;
  float s = head - aDir * t * len;

  vec3 p = at(s), q = at(s - aDir * max(.2, len * .02));
  float far = max(-p.z, .1);
  vec3 across = normalize(cross(p - q, p));
  // Never thinner than a pixel or so, or far trails would shimmer
  float wide = max((.2 + .16 * aRand.y) * mix(1., 1.5, uJam), far * uPixel * 2.6);
  wide = min(wide, far * uPixel * 70.);
  p += across * position.y * wide;
  gl_Position = projectionMatrix * vec4(p, 1.);

  float shown = smoothstep(0., .02, uCount * 1.02 - fract(aRand.x * 7.13 + aRand.z * 3.7));
  float haze = exp(-far * .011) * smoothstep(1.5, 9., far);
  float cut = 1. - uCut * smoothstep(-1.5, 1.5, s - 34. + aRand.y * 3.) * step(0., aDir);
  vAcross = position.y;
  vAlong = t;
  vKind = aDir;
  vHeat = aRand.y;
  vAlpha = shown * haze * cut * (uMirror < 0. ? .3 : 1.) * (1. - smoothstep(.35, .95, uJam));
}
`
const TRAIL_FRAGMENT = /* glsl */ `
uniform float uGlow, uMirror, uJam;
varying float vAcross, vAlong, vAlpha, vKind, vHeat;
void main() {
  float v = abs(vAcross);
  float sharp = uMirror < 0. ? 5. : 70.;
  float core = exp(-v * v * sharp);
  float halo = exp(-v * v * 6.) - .0025;
  // A trail fades behind its light. A car standing still is just a glow.
  float tail = mix(pow(1. - vAlong, 1.1) * smoothstep(0., .05, vAlong), pow(sin(vAlong * 3.1416), 2.) * 1.5, uJam);
  vec3 out_ = mix(vec3(1., .035, .03), vec3(1., .24, .02), vHeat * vHeat);
  vec3 in_ = mix(vec3(1., .52, .18), vec3(1., .82, .58), vHeat);
  vec3 c = vKind > 0. ? out_ : in_;
  vec3 hot = vKind > 0. ? vec3(1., .36, .2) : vec3(1., .96, .9);
  float a = vAlpha * tail * uGlow * (.3 + .7 * fract(vHeat * 37.)) * (vKind > 0. ? .85 : .62);
  gl_FragColor = vec4((c * halo * .26 + mix(c, hot, .75) * core * .95) * a, 1.);
}
`

const GROUND_VERTEX = /* glsl */ `
${CURVE}
varying vec2 vSpot;
varying float vFar;
void main() {
  float s = position.y * position.y * ${RANGE}. - 8. * (1. - position.y);
  vSpot = vec2(position.x * (75. + s * .5), s);
  vec4 p = viewMatrix * vec4(road(s, vec2(vSpot.x, 0.)), 1.);
  vFar = -p.z;
  gl_Position = projectionMatrix * p;
}
`
const GROUND_FRAGMENT = /* glsl */ `
uniform float uDrive, uGround, uGap, uSpread;
varying vec2 vSpot;
varying float vFar;
float hash(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5); }
void main() {
  float d = vSpot.y + uDrive;
  float x = abs(vSpot.x);
  float edge = uGap + uSpread * 4.4 + 1.4;
  float onRoad = smoothstep(edge + .5, edge, x);
  // Pools of light under the lamps
  float lamp = (fract((d - ${LAMP_PHASE}.) / ${LAMP_EVERY}. + .5) - .5) * ${LAMP_EVERY}.;
  float under = x - edge + 2.;
  float pool = exp(-(lamp * lamp) / 110. - under * under / 90.);
  float grain = .9 + .2 * hash(floor(vec2(vSpot.x * 26., d * 20.)));
  vec3 c = vec3(.30, .125, .035) * (pool * .75 + .10) * mix(1., grain, smoothstep(40., 10., vFar)) * mix(.12, 1., onRoad);
  // Edge lines and lane dashes
  float px = max(fwidth(vSpot.x), .001);
  float line = smoothstep(.09 + px, .09, abs(x - edge + .5));
  float dash = smoothstep(.07 + px, .07, abs(x - uGap - uSpread * 2.2)) * step(.62, fract(d / 9.));
  c += vec3(.85, .62, .40) * (line * .4 + dash * .5) * (.15 + pool) * smoothstep(110., 20., vFar);
  gl_FragColor = vec4(c * exp(-vFar * .014) * uGround, 1.);
}
`

const LAMP_VERTEX = /* glsl */ `
${CURVE}
attribute vec2 aIndex;
uniform float uGap, uSpread, uPosts;
varying vec2 vUv;
varying float vAlpha;
void main() {
  float s = mod(aIndex.x * ${LAMP_EVERY}. + ${LAMP_PHASE}. - uDrive + 8., ${LAMP_EVERY * 6}.) - 8.;
  float edge = uGap + uSpread * 4.4 + 1.4;
  vec4 p = viewMatrix * vec4(road(s, vec2(aIndex.y * (edge - 1.7), 9.15)), 1.);
  float far = max(-p.z, .1);
  p.xy += position.xy * clamp(far * .035, .9, 2.6);
  vUv = position.xy;
  vAlpha = exp(-far * .012) * smoothstep(5., 22., far) * smoothstep(-1., 8., s) * uPosts;
  gl_Position = projectionMatrix * p;
}
`
const LAMP_FRAGMENT = /* glsl */ `
uniform float uGround;
varying vec2 vUv;
varying float vAlpha;
void main() {
  float r = length(vUv);
  float ray = max(exp(-abs(vUv.x) * 60.) * exp(-abs(vUv.y) * 5.), exp(-abs(vUv.y) * 60.) * exp(-abs(vUv.x) * 5.));
  vec2 d = vec2(vUv.x + vUv.y, vUv.x - vUv.y) * .707;
  ray = max(ray, .6 * max(exp(-abs(d.x) * 70.) * exp(-abs(d.y) * 7.), exp(-abs(d.y) * 70.) * exp(-abs(d.x) * 7.)));
  float g = exp(-r * r * 150.) * 1.6 + exp(-r * 6.) * .3 + ray * .7;
  gl_FragColor = vec4(vec3(1., .62, .27) * g * vAlpha * uGround * smoothstep(1., .6, r), 1.);
}
`

const SKY_VERTEX = /* glsl */ `
varying vec2 vPos;
void main() { vPos = position.xy; gl_Position = vec4(position.xy, 1., 1.); }
`
const SKY_FRAGMENT = /* glsl */ `
uniform vec2 uVanish;
uniform float uAspect, uGlow, uGround;
varying vec2 vPos;
float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
void main() {
  vec2 d = (vPos - uVanish) * vec2(uAspect, 1.);
  float up = max(d.y, 0.);
  float haze = exp(-up * 3.2) * exp(-d.x * d.x * .28);
  float burst = exp(-dot(d, d) * 9.);
  vec3 c = vec3(.022, .016, .018);
  c += (vec3(.30, .105, .035) * haze * .72 + vec3(.9, .42, .16) * burst * .34) * uGround;
  // A low skyline on the horizon, with a few windows still lit
  float col = floor(d.x * 34.);
  float tall = (.012 + .075 * pow(hash(vec2(col, 3.)), 2.)) * exp(-d.x * d.x * .5);
  if (d.y > 0. && d.y < tall) {
    c *= .45;
    vec2 pane = vec2(d.x * 170., d.y * 150.);
    float on = step(.8, hash(floor(pane) + 5.)) * step(.35, fract(pane.x)) * step(.4, fract(pane.y));
    c += mix(vec3(.75, .4, .16), vec3(.8, .7, .55), hash(floor(pane) + 9.)) * on * .5 * uGround;
  }
  c += (hash(vPos * 913.) - .5) / 180.;
  gl_FragColor = vec4(c, 1.);
}
`

const PAINT_VERTEX = /* glsl */ `
${CURVE}
uniform float uAt;
uniform vec2 uSize;
varying vec2 vUv;
varying float vFar, vAhead;
void main() {
  vUv = uv;
  float s = uAt - uDrive + (uv.y - .5) * uSize.y;
  vAhead = s;
  vec4 p = viewMatrix * vec4(road(s, vec2((uv.x - .5) * uSize.x, .03)), 1.);
  vFar = -p.z;
  gl_Position = projectionMatrix * p;
}
`
const PAINT_FRAGMENT = /* glsl */ `
uniform sampler2D uMap;
uniform float uGround, uDrive;
uniform vec3 uTint;
varying vec2 vUv;
varying float vFar, vAhead;
float hash(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5); }
void main() {
  float a = texture2D(uMap, vUv).a;
  float worn = .94 + .06 * step(.22, hash(floor(vUv * vec2(260., 420.))));
  float lit = exp(-max(vFar - 12., 0.) * .032) * smoothstep(1., 6., vFar);
  gl_FragColor = vec4(uTint * worn, a * lit * uGround);
}
`

const LETTER_VERTEX = /* glsl */ `
${CURVE}
attribute float aLayer;
uniform float uAt, uMirror, uX, uLift, uTurn;
uniform vec2 uSize;
varying vec2 vUv;
varying float vLayer, vFar;
varying vec3 vSpot;
void main() {
  vUv = uv;
  vLayer = aLayer;
  float s = uAt - uDrive;
  // The letters lift away overhead, like a gantry, as the visitor drives under them
  float lift = uLift + 17. * smoothstep(29., 11., s);
  vec3 p = vec3((uv.x - .5) * uSize.x, uv.y * uSize.y + lift, -aLayer * 1.5);
  float c = cos(uTurn), n = sin(uTurn);
  p.xz = vec2(c * p.x + n * p.z, -n * p.x + c * p.z);
  p += vec3(uX, 0., -s);
  p.y *= uMirror;
  vSpot = p;
  vec4 v = viewMatrix * vec4(p, 1.);
  vFar = -v.z;
  gl_Position = projectionMatrix * v;
}
`
const LETTER_FRAGMENT = /* glsl */ `
uniform sampler2D uMap;
uniform float uMirror, uSweep;
varying vec2 vUv;
varying float vLayer, vFar;
varying vec3 vSpot;
void main() {
  float a = texture2D(uMap, vUv).a;
  float w = max(fwidth(a), .001);
  a = smoothstep(.5 - w, .5 + w, a);
  if (a < .02) discard;
  float up = vUv.y;
  // Headlights sweep across on arrival; after that the face is lit from the road below.
  float sweep = smoothstep(0., .22, uSweep * 1.5 - vUv.x * 1.1 - up * .12);
  float flash = exp(-pow((uSweep * 1.5 - vUv.x * 1.1 - .12) * 7., 2.)) * step(uSweep, .999);
  vec3 face = mix(vec3(1., .80, .58), vec3(1., .965, .91), smoothstep(-.1, .75, up));
  vec3 side = mix(vec3(1., .13, .05), vec3(1., .52, .16), vUv.x) * mix(.95, .28, up);
  vec3 c = vLayer < .01 ? face : side * (1. - vLayer * .55);
  c *= mix(.035, 1., sweep);
  c += vec3(1., .8, .5) * flash * (vLayer < .01 ? .6 : 1.4);
  float near = smoothstep(2., 6., vFar);
  if (uMirror < 0.) {
    gl_FragColor = vec4(c * a * .15 * pow(1. - up, 4.5) * near * (vLayer < .01 ? 1. : .05), 1.);
  } else gl_FragColor = vec4(c, near * a);
}
`

/** Words drawn once, large, and used as a mask. Every line fills the width. */
function lettering(lines: string[], ratio: number) {
  const canvas = document.createElement('canvas')
  const ctx = canvas.getContext('2d')!
  const font = (size: number) => `800 ${size}px 'Barlow Condensed'`
  const wide = 2400
  ctx.font = font(100)
  const sizes = lines.map((l) => (wide / ctx.measureText(l).width) * 100)
  const gap = wide * 0.035
  const natural = sizes.reduce((sum, size) => sum + size * 0.7, 0) + gap * (lines.length - 1)
  canvas.width = wide + 8
  canvas.height = Math.min(4000, Math.ceil(ratio ? wide * ratio : natural) + 8)
  ctx.fillStyle = '#fff'
  ctx.translate(4, 4)
  // Painted words share the height equally; standing ones keep their proportions.
  const share = (canvas.height - 8 - gap * 1.6 * (lines.length - 1)) / lines.length
  let y = 0
  lines.forEach((line, i) => {
    const cap = sizes[i] * 0.7
    const tall = ratio ? share : cap
    ctx.save()
    ctx.translate(0, y)
    ctx.scale(1, tall / cap)
    ctx.font = font(sizes[i])
    ctx.fillText(line, 0, cap)
    ctx.restore()
    y += tall + gap * (ratio ? 1.6 : 1)
  })
  const map = new THREE.CanvasTexture(canvas)
  map.anisotropy = 8
  return { map, ratio: canvas.height / canvas.width }
}

export async function createRoad(canvas: HTMLCanvasElement, decals: Decal[], city: { buildings: Building[]; boards: Board[] }) {
  await Promise.all([document.fonts.load("800 100px 'Barlow Condensed'", 'MADHUR')])
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' })
  renderer.outputColorSpace = THREE.LinearSRGBColorSpace
  renderer.sortObjects = true
  const scene = new THREE.Scene()
  const camera = new THREE.PerspectiveCamera(50, 1, 0.5, 400)
  const small = Math.min(innerWidth, innerHeight) < 600

  const u = {
    uBend: { value: 0 }, uWave: { value: 0 }, uHill: { value: 0 }, uDrive: { value: 0 },
    uTravel: { value: 0 }, uGap: { value: 1 }, uSpread: { value: 1 }, uCount: { value: 1 }, uLength: { value: 30 },
    uJam: { value: 0 }, uCut: { value: 0 }, uPixel: { value: 0.001 }, uExposure: { value: 0 },
    uGlow: { value: 1 }, uGround: { value: 1 }, uVanish: { value: new THREE.Vector2() }, uAspect: { value: 1 },
    uSweep: { value: 0 }, uCrawl: { value: 0 }, uCity: { value: 0 }, uPosts: { value: 1 },
  }
  const trash: { dispose(): void }[] = []
  const keep = <T extends { dispose(): void }>(t: T) => (trash.push(t), t)
  const shader = (vertexShader: string, fragmentShader: string, extra: THREE.ShaderMaterialParameters = {}, own: Record<string, THREE.IUniform> = {}) =>
    keep(new THREE.ShaderMaterial({ vertexShader, fragmentShader, uniforms: { ...u, ...own }, ...extra }))
  const add = (geometry: THREE.BufferGeometry, material: THREE.Material, order: number) => {
    const mesh = new THREE.Mesh(geometry, material)
    mesh.frustumCulled = false
    mesh.renderOrder = order
    scene.add(mesh)
    return mesh
  }
  const light = { blending: THREE.AdditiveBlending, transparent: true, depthWrite: false }

  add(keep(new THREE.PlaneGeometry(2, 2)), shader(SKY_VERTEX, SKY_FRAGMENT, { depthTest: false, depthWrite: false }), 0)
  const floor = keep(new THREE.PlaneGeometry(2, 1, 16, 90))
  floor.translate(0, 0.5, 0)
  add(floor, shader(GROUND_VERTEX, GROUND_FRAGMENT, { side: THREE.DoubleSide, depthWrite: false }), 1)

  // Painted words and standing letters
  const layers = 26
  const standing: THREE.Mesh[] = []
  const painted: { mesh: THREE.Mesh; at: number; depth: number; standing: boolean }[] = []
  for (const d of decals) {
    const { map, ratio } = lettering(d.lines, d.standing ? 0 : 0.62)
    keep(map)
    const size = new THREE.Vector2(d.width, d.standing ? d.width * ratio * d.depth : d.depth)
    const own = {
      uMap: { value: map }, uAt: { value: d.at }, uSize: { value: size }, uTint: { value: new THREE.Color(1, 0.93, 0.8) },
      uX: { value: d.x ?? 0 }, uLift: { value: d.lift ?? 0 }, uTurn: { value: d.turn ?? 0 },
    }
    if (!d.standing) {
      const plane = keep(new THREE.PlaneGeometry(1, 1, 1, 24))
      painted.push({ mesh: add(plane, shader(PAINT_VERTEX, PAINT_FRAGMENT, { transparent: true, depthWrite: false, side: THREE.DoubleSide }, own), 3), at: d.at, depth: d.depth, standing: false })
      continue
    }
    const slab = keep(new THREE.InstancedBufferGeometry())
    const plane = new THREE.PlaneGeometry(1, 1)
    slab.index = plane.index
    slab.attributes.position = plane.attributes.position
    slab.attributes.uv = plane.attributes.uv
    slab.instanceCount = layers
    slab.setAttribute('aLayer', new THREE.InstancedBufferAttribute(new Float32Array(layers).map((_, i) => i / (layers - 1)), 1))
    const mirror = shader(LETTER_VERTEX, LETTER_FRAGMENT, { ...light, depthTest: false, side: THREE.DoubleSide }, { ...own, uMirror: { value: -1 } })
    const real = shader(LETTER_VERTEX, LETTER_FRAGMENT, { side: THREE.DoubleSide, transparent: true }, { ...own, uMirror: { value: 1 } })
    for (const mesh of [add(slab, mirror, 2), add(slab, real, 5)]) {
      standing.push(mesh)
      painted.push({ mesh, at: d.at, depth: 6, standing: true })
    }
  }

  // Trails: pairs of lights, half going each way
  const cars = small ? 260 : 520
  const steps = 26
  const ribbon = keep(new THREE.InstancedBufferGeometry())
  const spots: number[] = []
  const index: number[] = []
  for (let i = 0; i <= steps; i++) {
    spots.push(i / steps, -1, 0, i / steps, 1, 0)
    if (i < steps) index.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2)
  }
  ribbon.setIndex(index)
  ribbon.setAttribute('position', new THREE.Float32BufferAttribute(spots, 3))
  const lane = new Float32Array(cars * 4), rand = new Float32Array(cars * 8), dir = new Float32Array(cars * 2)
  let seed = 7
  const random = () => ((seed = (seed * 16807) % 2147483647) / 2147483647)
  for (let c = 0; c < cars; c++) {
    const l = Math.floor(random() * 4) + 0.5 + (random() - 0.5) * 0.35
    const y = 0.35 + random() ** 2 * 0.9
    const r = [random(), random(), random()]
    for (const k of [0, 1]) {
      const i = c * 2 + k
      lane.set([l, y], i * 2)
      rand.set([...r, k ? 0.5 : -0.5], i * 4)
      dir[i] = c % 2 ? 1 : -1
    }
  }
  ribbon.setAttribute('aLane', new THREE.InstancedBufferAttribute(lane, 2))
  ribbon.setAttribute('aRand', new THREE.InstancedBufferAttribute(rand, 4))
  ribbon.setAttribute('aDir', new THREE.InstancedBufferAttribute(dir, 1))
  ribbon.instanceCount = cars * 2
  add(ribbon, shader(TRAIL_VERTEX, TRAIL_FRAGMENT, { ...light, depthTest: false, side: THREE.DoubleSide }, { uMirror: { value: -1 } }), 2)
  add(ribbon, shader(TRAIL_VERTEX, TRAIL_FRAGMENT, { ...light, side: THREE.DoubleSide }, { uMirror: { value: 1 } }), 6)

  const lamps = keep(new THREE.InstancedBufferGeometry())
  const quad = new THREE.PlaneGeometry(2, 2)
  lamps.index = quad.index
  lamps.attributes.position = quad.attributes.position
  lamps.setAttribute('aIndex', new THREE.InstancedBufferAttribute(new Float32Array(Array.from({ length: 12 }, (_, i) => [i >> 1, i % 2 ? 1 : -1]).flat()), 2))
  lamps.instanceCount = 12
  add(lamps, shader(LAMP_VERTEX, LAMP_FRAGMENT, light), 6)

  const kit: Kit = { keep, shader, add, light }
  const roadside = addRoadside(kit)
  const town = addCity(kit, city.buildings, city.boards)
  // The runner joins when their model has loaded; nothing waits for them
  let runner: Runner | null = null
  let gone = false
  createRunner(scene, (group) => renderer.compileAsync(group, camera, scene)).then((r) => (gone ? r.destroy() : (runner = r)), (error) => console.warn('The runner could not join:', error))

  const pointer = { x: 0, y: 0, sx: 0, sy: 0, rush: 0 }
  let width = 0, height = 0
  // If frames come slowly, draw fewer pixels until they don't
  let quality = 1
  let pace = 16
  let before = 0
  let settled = performance.now() + 4000
  const adapt = () => {
    const now = performance.now()
    const took = now - before
    before = now
    // A long gap is a hidden tab, not a slow frame
    if (took > 250) return
    pace += (Math.min(took, 50) - pace) * 0.06
    if (now < settled || pace < 21 || quality < 0.6) return
    quality *= 0.8
    pace = 16
    settled = now + 1200
    width = 0
  }
  const resize = () => {
    if (canvas.clientWidth === width && Math.abs(canvas.clientHeight - height) < 1) return
    width = canvas.clientWidth
    height = canvas.clientHeight
    renderer.setPixelRatio(Math.min(devicePixelRatio, small ? 1.75 : 1.4) * quality)
    renderer.setSize(width, height, false)
    u.uAspect.value = camera.aspect = width / height
  }

  const spot = new THREE.Vector3()
  /** Where a point beside the road lands on the page, and how large a metre is there. */
  const project = (s: number, x: number, y: number) => {
    const f = Math.max(s, 0)
    spot.set(x + u.uBend.value * f * f * 0.001 + u.uWave.value * (Math.sin(s * 0.043 + 1.2) - Math.sin(1.2)), y + u.uHill.value * f * f * 0.001, -s)
    spot.applyMatrix4(camera.matrixWorldInverse)
    const metre = height / (2 * Math.tan((camera.fov * Math.PI) / 360) * Math.max(-spot.z, 0.01))
    return { x: width / 2 + spot.x * metre, y: height / 2 - spot.y * metre, metre, behind: spot.z > -1 }
  }

  // Shaders are prepared in the background, so nothing on the page waits for them
  await renderer.compileAsync(scene, camera)

  return {
    project,
    movePointer(x: number, y: number) {
      pointer.x = (x / innerWidth) * 2 - 1
      pointer.y = (y / innerHeight) * 2 - 1
    },
    /** A press opens the shutter: the traffic surges and its trails grow. */
    rush() { pointer.rush = 1 },
    frame(pose: Pose, drive: number, extra: { jam: number; cut: number; exposure: number; sweep: number; city: number; runner: Place; hurry: number }, dt: number) {
      if (dt) adapt()
      resize()
      // Dim sections do not need every car
      ribbon.instanceCount = Math.ceil(cars * 2 * Math.min(1, Math.max(0.35, pose.glow / 0.4)))
      pointer.sx += (pointer.x - pointer.sx) * Math.min(1, dt * 4)
      pointer.sy += (pointer.y - pointer.sy) * Math.min(1, dt * 4)
      pointer.rush *= Math.exp(-dt * 1.3)
      camera.position.set(pose.x + pointer.sx * 0.9, pose.y - pointer.sy * 0.35, 0)
      camera.rotation.set(pose.pitch, pose.yaw - pointer.sx * 0.02, pose.roll, 'YXZ')
      // Scenes are framed for a laptop or an upright phone; narrower windows of either kind see wider
      const shape = width / height
      const framed = shape < 1 ? 0.462 : 1.6
      camera.fov = (Math.atan(Math.tan((pose.fov * Math.PI) / 360) * Math.max(1, framed / shape)) * 360) / Math.PI
      camera.updateProjectionMatrix()
      camera.updateMatrixWorld()
      u.uBend.value = pose.bend
      u.uWave.value = pose.wave
      u.uHill.value = pose.hill
      u.uGap.value = pose.gap
      u.uSpread.value = pose.spread
      u.uCount.value = pose.count
      u.uLength.value = pose.length * (1 + pointer.rush * 1.4)
      u.uGlow.value = pose.glow * (1 + pointer.rush * 0.35)
      u.uGround.value = pose.ground
      u.uDrive.value = drive
      u.uJam.value = extra.jam
      u.uCut.value = extra.cut
      u.uExposure.value = extra.exposure
      u.uSweep.value = extra.sweep
      u.uTravel.value += dt * 34 * pose.speed * (1 + pointer.rush * 3)
      u.uCrawl.value += dt * 26 * Math.max(0, pose.speed - 0.03) * extra.jam
      u.uCity.value = extra.city
      u.uPosts.value = pose.posts
      roadside.show(extra.jam)
      town.show(extra.city > 0.01)
      u.uPixel.value = (2 * Math.tan((camera.fov * Math.PI) / 360)) / height
      const end = project(260, 0, 0)
      u.uVanish.value.set((end.x / width) * 2 - 1, 1 - (end.y / height) * 2)
      for (const d of painted) {
        const s = d.at - drive
        d.mesh.visible = d.standing ? s > 1 && s < 90 : s > -d.depth && s < 110
      }
      if (runner) {
        const { x, s } = extra.runner
        const across = (at: number) => x + pose.bend * at * at * 0.001 + pose.wave * (Math.sin(at * 0.043 + 1.2) - Math.sin(1.2))
        const f = Math.max(s, 0)
        // They face along the road, wherever it turns
        const turn = extra.runner.turn - Math.atan(across(f + 0.5) - across(f - 0.5)) * extra.runner.run
        runner.frame({ ...extra.runner, turn }, { x: across(f), y: pose.hill * f * f * 0.001, z: -s }, extra.hurry, camera, dt)
      }
      renderer.render(scene, camera)
    },
    destroy() {
      gone = true
      runner?.destroy()
      trash.forEach((t) => t.dispose())
      renderer.dispose()
    },
  }
}
export type Road = Awaited<ReturnType<typeof createRoad>>
