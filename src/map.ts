import * as THREE from 'three'
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js'
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js'
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js'

/**
 * The first screen: the whole site as a city seen from above. One road runs through it, and every
 * section is a landmark beside that road. Lights drive to them in turn, or to the one being pointed
 * at. Scrolling brings the camera down onto the road, where the rest of the page takes over.
 */

type V3 = [number, number, number]

/** Where each section stands, the roof its sign stands on, and the side road that leads to it. */
const PLACES: { spot: [number, number]; roof: [number, number, number]; clear: number; road: [number, number][] }[] = [
  { spot: [-15, -1], roof: [4.3, 12.2, -1.1], clear: 8.6, road: [[-18, 17.6], [-20, 11], [-17, 5]] },
  { spot: [12, 19], roof: [-3.1, 7.5, -2.6], clear: 9, road: [[1, 8], [6, 11.5], [9, 16]] },
  { spot: [12, -21], roof: [0, 10.2, 0], clear: 9, road: [[17, -2.2], [17.5, -9], [14, -16]] },
  { spot: [-3, 41], roof: [0, 10.4, 0], clear: 6.5, road: [[-14, 16.4], [-11, 25], [-5.5, 38.5]] },
]
const MAIN: [number, number][] = [[-120, 60], [-60, 34], [-22, 20], [-6, 12], [6, 4], [20, -4], [38, -13], [110, -46]]

const FADE = /* glsl */ `
float fade(vec2 p) { return smoothstep(74., 26., length(p - vec2(9., -4.))); }
float hash(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5); }
const vec3 NIGHT = vec3(.0235, .0157, .0196);
`

const LAND_VERTEX = /* glsl */ `
varying vec2 vAt;
void main() { vAt = position.xz; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); }
`
const LAND_FRAGMENT = /* glsl */ `
${FADE}
uniform float uRise;
varying vec2 vAt;
void main() {
  // Streets, with a lamp every few metres
  vec2 g = abs(fract(vAt / 8. + .5) - .5) * 8.;
  float street = smoothstep(.75, .45, min(g.x, g.y));
  vec2 q = (fract(vAt / 1.5) - .5) * 1.5;
  vec3 c = vec3(.028, .017, .015) + vec3(1., .42, .13) * street * (.07 + .60 * exp(-dot(q, q) * 9.)) * smoothstep(.1, .7, uRise);
  gl_FragColor = vec4(mix(NIGHT, c, fade(vAt)), 1.);
}
`

const HOUSE_VERTEX = /* glsl */ `
${FADE}
attribute vec3 aAt;
uniform float uRise;
varying vec3 vN, vP;
varying vec2 vAt;
void main() {
  // The city comes up outwards from the road
  float mine = smoothstep(0., 1., clamp(uRise * 2.2 - length(aAt.xy - vec2(4., 2.)) / 70. - hash(aAt.xy) * .25, 0., 1.));
  vN = normal;
  vP = position * vec3(2.7, aAt.z * mine, 2.7);
  vAt = aAt.xy;
  gl_Position = projectionMatrix * viewMatrix * vec4(vP + vec3(aAt.x, 0., aAt.y), 1.);
}
`
const HOUSE_FRAGMENT = /* glsl */ `
${FADE}
uniform float uTime;
varying vec3 vN, vP;
varying vec2 vAt;
void main() {
  vec3 c;
  if (vN.y > .5) {
    vec2 e = 1.35 - abs(vP.xz);
    c = vec3(.040, .024, .021) + vec3(.20, .08, .03) * smoothstep(.14, .05, min(e.x, e.y));
  } else {
    float side = step(.5, abs(vN.x));
    vec2 w = vec2(side > .5 ? vP.z : vP.x, vP.y) * vec2(1.5, 1.35) + 20.;
    vec2 id = floor(w), f = fract(w);
    // Now and then somebody turns a light on or off
    float turn = floor(uTime * .12 + hash(id + vAt) * 9.);
    float on = step(.60, hash(id + vAt + turn * .37));
    float pane = step(.18, f.x) * step(f.x, .86) * step(.26, f.y) * step(f.y, .84);
    c = mix(vec3(.040, .022, .018), vec3(.024, .015, .014), side) + vec3(.5, .18, .05) * exp(-vP.y * .8) * .3;
    c += mix(vec3(1., .5, .18), vec3(1., .86, .62), hash(id + 7.)) * on * pane * .60 * (.4 + .6 * hash(id + 3.));
  }
  gl_FragColor = vec4(mix(NIGHT, c, fade(vAt)), 1.);
}
`

const MARK_VERTEX = /* glsl */ `
attribute vec3 aColour;
attribute vec2 aKind;
uniform float uRise;
uniform vec4 uLit;
varying vec3 vN, vColour;
varying float vGlow, vLit;
void main() {
  vN = normal;
  vColour = aColour;
  vGlow = aKind.y;
  int k = int(aKind.x + .5);
  vLit = k == 0 ? uLit.x : k == 1 ? uLit.y : k == 2 ? uLit.z : uLit.w;
  float mine = smoothstep(0., 1., clamp(uRise * 2. - .45 - aKind.x * .16, 0., 1.));
  gl_Position = projectionMatrix * viewMatrix * vec4(position * vec3(1., mine, 1.), 1.);
}
`
const MARK_FRAGMENT = /* glsl */ `
varying vec3 vN, vColour;
varying float vGlow, vLit;
void main() {
  float shade = vN.y > .5 ? .72 : abs(vN.x) > .5 ? .46 : 1.;
  vec3 c = vColour * mix(shade, mix(shade, 1., .35), vGlow);
  c *= vGlow > .5 ? .70 + vLit * .42 : 1. + vLit * .9;
  gl_FragColor = vec4(c, 1.);
}
`

const DECK_VERTEX = /* glsl */ `
attribute vec3 aColour;
varying vec3 vColour;
varying vec2 vAt;
void main() { vColour = aColour; vAt = position.xz; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); }
`
const DECK_FRAGMENT = /* glsl */ `
${FADE}
varying vec3 vColour;
varying vec2 vAt;
void main() { gl_FragColor = vec4(mix(NIGHT, vColour, fade(vAt)), 1.); }
`

/** One strip of light per car lane. `aRun` = distance along, seed, direction, which road. */
const LIGHT_VERTEX = /* glsl */ `
attribute vec3 aColour;
attribute vec4 aRun;
attribute float aSoft;
varying vec3 vColour;
varying vec4 vRun;
varying vec2 vAt;
varying float vSoft;
void main() { vColour = aColour; vRun = aRun; vSoft = aSoft; vAt = position.xz; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); }
`
const LIGHT_FRAGMENT = /* glsl */ `
${FADE}
uniform float uTime, uRise, uTurn;
uniform float uHead[5];
varying vec3 vColour;
varying vec4 vRun;
varying vec2 vAt;
varying float vSoft;
void main() {
  // Long trails with gaps between them, all moving
  float speed = 7. + 9. * fract(vRun.y * 7.3);
  float d = vRun.x * vRun.z - uTime * speed + vRun.y * 90.;
  float size = 16. + 22. * fract(vRun.y * 3.7);
  float t = fract(d / size), here = hash(vec2(floor(d / size), vRun.y * 50.));
  float trail = .14 + step(.28, here) * smoothstep(0., .8, t) * smoothstep(1., .985, t) * (.45 + .55 * here);
  vec3 c = vColour * trail;
  // The light being sent somewhere
  int k = int(vRun.w + .5);
  float head = k == 0 ? uHead[0] : k == 1 ? uHead[1] : k == 2 ? uHead[2] : k == 3 ? uHead[3] : uHead[4];
  float behind = head - vRun.x;
  float reach = k == 0 ? smoothstep(uTurn + 2., uTurn - 2., vRun.x) : 1.;
  c += vec3(1., .84, .58) * smoothstep(0., 7., behind) * exp(-behind * .11) * (k == 0 ? .5 : .9) * reach * step(0., head);
  // The roads are drawn in from the near end
  float drawn = smoothstep(0., 14., uRise * 330. - 40. - vRun.x - (k == 0 ? 0. : 110.));
  gl_FragColor = vec4(c * vSoft * drawn * fade(vAt), 1.);
}
`

const RING_VERTEX = /* glsl */ `
attribute float aRing;
uniform float uTime, uRise;
uniform vec3 uAt;
varying float vAlpha;
void main() {
  float t = fract(uTime * .22 + aRing / 3.);
  vAlpha = smoothstep(0., .15, t) * pow(1. - t, 1.3) * smoothstep(.75, 1., uRise);
  vec3 p = position * (.6 + t * 5.);
  gl_Position = projectionMatrix * viewMatrix * vec4(p + uAt, 1.);
}
`
const RING_FRAGMENT = /* glsl */ `
uniform vec4 uLit;
varying float vAlpha;
void main() { gl_FragColor = vec4(vec3(1., .60, .26) * vAlpha * (.95 + uLit.w), 1.); }
`

const HUES: V3[] = [[1, 0.91, 0.8], [1, 0.76, 0.43], [1, 0.6, 0.21], [1, 0.48, 0.17], [1, 0.32, 0.15], [1, 0.2, 0.15]]

/** The landmarks, as one shape. */
function landmarks() {
  const position: number[] = [], normal: number[] = [], colour: number[] = [], kind: number[] = []
  const put = (which: number, glow: number, [r, g, b]: V3, w: number, h: number, d: number, x: number, y: number, z: number) => {
    const [px, pz] = PLACES[which].spot
    const box = new THREE.BoxGeometry(w, h, d).translate(px + x, y + h / 2, pz + z).toNonIndexed()
    position.push(...box.attributes.position.array)
    normal.push(...box.attributes.normal.array)
    for (let i = 0; i < box.attributes.position.count; i++) { colour.push(r, g, b); kind.push(which, glow) }
  }
  const dark: V3 = [0.078, 0.044, 0.035]

  // Experience: three towers, each taller than the last
  ;[5, 8.4, 12.2].forEach((tall, i) => {
    const x = (i - 1) * 4.3, z = (1 - i) * 1.1, floors = Math.floor(tall / 1.35)
    put(0, 0, dark, 3.5, tall, 3.5, x, 0, z)
    for (let f = 0; f < floors; f++) put(0, 1, f % 3 === 1 ? [1, 0.8, 0.5] : [0.92, 0.5, 0.18], 3.62, 0.46, 3.62, x, 0.7 + f * 1.35, z)
  })
  // Projects: four buildings, each showing a screen
  ;([[-3.1, -2.6, 7.4, 0], [2.9, -2.6, 6, 1], [-3.1, 2.7, 4.6, 2], [2.9, 2.7, 3.7, 3]] as const).forEach(([x, z, tall, i]) => {
    put(1, 0, dark, 4.6, tall, 3.4, x, 0, z)
    const c = ([[1, 0.62, 0.24], [1, 0.86, 0.64], [1, 0.36, 0.16], [1, 0.72, 0.36]] as V3[])[i]
    put(1, 1, c, 4, 2.7, 0.1, x, tall - 3.05, z + 1.75)
    // A window with a title bar and a few lines, small enough to read as a screen
    for (const [w, h, dx, dy] of [[3.5, 0.24, 0, 2.2], [1.1, 1.5, -1.2, 0.35], [2.1, 0.3, 0.7, 1.5], [2.1, 0.3, 0.7, 0.95], [1.5, 0.3, 0.4, 0.4]]) put(1, 0, [0.2, 0.075, 0.035], w, h, 0.06, x + dx, tall - 3.05 + dy, z + 1.82)
    put(1, 1, c, 4.7, 0.14, 3.5, x, tall, z)
  })
  // What I work with: six layers, one for each area
  HUES.forEach((c, i) => {
    put(2, 0, [c[0] * 0.2, c[1] * 0.13, c[2] * 0.12], 7.6, 1.15, 5.8, 0, i * 1.72, 0)
    put(2, 1, c, 7.9, 0.42, 6.1, 0, i * 1.72 + 1.15, 0)
  })
  // Contact: a mast that calls out
  put(3, 0, dark, 4, 2.6, 4, 0, 0, 0)
  put(3, 1, [1, 0.6, 0.24], 4.1, 0.2, 4.1, 0, 2.6, 0)
  put(3, 0, [0.2, 0.09, 0.05], 0.5, 7, 0.5, 0, 2.6, 0)
  for (let i = 0; i < 3; i++) put(3, 0, [0.2, 0.09, 0.05], 1.7 - i * 0.3, 0.16, 1.7 - i * 0.3, 0, 4.4 + i * 2, 0)
  put(3, 1, [1, 0.3, 0.16], 0.8, 0.8, 0.8, 0, 9.6, 0)

  const shape = new THREE.BufferGeometry()
  shape.setAttribute('position', new THREE.Float32BufferAttribute(position, 3))
  shape.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3))
  shape.setAttribute('aColour', new THREE.Float32BufferAttribute(colour, 3))
  shape.setAttribute('aKind', new THREE.Float32BufferAttribute(kind, 2))
  return shape
}

type Path = { points: THREE.Vector3[]; sides: THREE.Vector3[]; step: number; length: number }
function path(list: [number, number][], y: number): Path {
  const curve = new THREE.CatmullRomCurve3(list.map(([x, z]) => new THREE.Vector3(x, y, z)), false, 'centripetal')
  const length = curve.getLength(), n = Math.round(length / 0.9), points = curve.getSpacedPoints(n), up = new THREE.Vector3(0, 1, 0)
  const sides = points.map((_, i) => new THREE.Vector3().subVectors(points[Math.min(n, i + 1)], points[Math.max(0, i - 1)]).cross(up).normalize())
  return { points, sides, step: length / n, length }
}

export async function createMap(canvas: HTMLCanvasElement) {
  const renderer = new THREE.WebGLRenderer({ canvas, powerPreference: 'high-performance' })
  renderer.outputColorSpace = THREE.LinearSRGBColorSpace
  renderer.setClearColor(0x060405)
  const scene = new THREE.Scene()
  const camera = new THREE.PerspectiveCamera(28, 1, 0.5, 600)
  const u = { uTime: { value: 0 }, uRise: { value: 0 }, uHead: { value: [-1, -1, -1, -1, -1] }, uTurn: { value: 0 }, uLit: { value: new THREE.Vector4() } }
  const trash: { dispose(): void }[] = [renderer]
  const add = (geometry: THREE.BufferGeometry, vertexShader: string, fragmentShader: string, extra: THREE.ShaderMaterialParameters = {}, own = {}) => {
    const material = new THREE.ShaderMaterial({ vertexShader, fragmentShader, uniforms: { ...u, ...own }, ...extra })
    const mesh = new THREE.Mesh(geometry, material)
    mesh.frustumCulled = false
    trash.push(geometry, material)
    scene.add(mesh)
  }
  const light = { transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }
  let seed = 5
  const random = () => ((seed = (seed * 16807) % 2147483647) / 2147483647)

  add(new THREE.PlaneGeometry(500, 500).rotateX(-Math.PI / 2), LAND_VERTEX, LAND_FRAGMENT)

  // Roads
  const roads = [path(MAIN, 0.12), ...PLACES.map((p) => path(p.road, 0.16))]
  const deck = { position: [] as number[], aColour: [] as number[], index: [] as number[] }
  const lights = { position: [] as number[], aColour: [] as number[], aRun: [] as number[], aSoft: [] as number[], index: [] as number[] }
  roads.forEach(({ points, sides, step }, k) => {
    const wide = k ? 1.7 : 4, lanes = k ? 9 : 26
    const strip = (to: { position: number[]; index: number[] }, a: number, b: number, y: number, each: (i: number) => void) => {
      const first = to.position.length / 3
      points.forEach((p, i) => {
        for (const o of [a, b]) { to.position.push(p.x + sides[i].x * o, p.y + y, p.z + sides[i].z * o); each(i) }
        if (i) { const n = first + i * 2; to.index.push(n - 2, n - 1, n, n - 1, n + 1, n) }
      })
    }
    strip(deck, -wide / 2 - 0.3, wide / 2 + 0.3, 0, () => deck.aColour.push(0.03, 0.019, 0.017))
    for (let l = 0; l < lanes; l++) {
      const t = ((l + 0.5) / lanes) * 2 - 1
      // Red going away on the left, white coming back on the right
      const red = t < 0
      const hot: V3 = red ? (random() > 0.7 ? [1, 0.42, 0.2] : [1, 0.11, 0.05]) : random() > 0.45 ? [1, 0.86, 0.62] : [1, 0.58, 0.24]
      const own = random(), power = 0.4 + random() * 0.6, o = (t * wide) / 2 + Math.sign(t) * 0.1, y = 0.08 + random() * 0.12
      for (const [half, soft] of [[0.045, 1], [0.17, 0.2]]) strip(lights, o - half, o + half, y, (i) => {
        lights.aColour.push(hot[0] * power, hot[1] * power, hot[2] * power)
        lights.aRun.push(i * step, own, red ? 1 : -1, k)
        lights.aSoft.push(soft)
      })
    }
  })
  const shape = (data: Record<string, number[]>, sizes: Record<string, number>) => {
    const g = new THREE.BufferGeometry()
    for (const [name, size] of Object.entries(sizes)) g.setAttribute(name, new THREE.Float32BufferAttribute(data[name], size))
    g.setIndex(data.index)
    return g
  }
  add(shape(deck, { position: 3, aColour: 3 }), DECK_VERTEX, DECK_FRAGMENT, { side: THREE.DoubleSide })

  // Houses, kept clear of the roads and the landmarks
  const near = roads.flatMap((r) => r.points)
  const houses: number[] = []
  for (let x = -82; x < 92; x += 4) for (let z = -90; z < 62; z += 4) {
    const cx = x + 2, cz = z + 2
    if (near.some((p) => Math.hypot(p.x - cx, p.z - cz) < 4.7) || PLACES.some((p) => Math.hypot(p.spot[0] - cx, p.spot[1] - cz) < p.clear) || random() < 0.2) continue
    // Low in front of a landmark, so nothing hides it
    const infront = PLACES.some((p) => { const dx = cx - p.spot[0], dz = cz - p.spot[1]; return dz - dx * 0.6 > 0 && Math.hypot(dx, dz) < 17 })
    houses.push(cx, cz, 1 + random() ** 2 * (infront ? 1 : 4))
  }
  const box = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0)
  const house = new THREE.InstancedBufferGeometry()
  house.index = box.index
  house.setAttribute('position', box.attributes.position)
  house.setAttribute('normal', box.attributes.normal)
  house.setAttribute('aAt', new THREE.InstancedBufferAttribute(new Float32Array(houses), 3))
  house.instanceCount = houses.length / 3
  add(house, HOUSE_VERTEX, HOUSE_FRAGMENT)
  add(landmarks(), MARK_VERTEX, MARK_FRAGMENT)
  add(shape(lights, { position: 3, aColour: 3, aRun: 4, aSoft: 1 }), LIGHT_VERTEX, LIGHT_FRAGMENT, light)

  const hoop = new THREE.TorusGeometry(1, 0.035, 6, 64).rotateX(Math.PI / 2)
  const rings = new THREE.InstancedBufferGeometry()
  rings.index = hoop.index
  rings.setAttribute('position', hoop.attributes.position)
  rings.setAttribute('aRing', new THREE.InstancedBufferAttribute(new Float32Array([0, 1, 2]), 1))
  rings.instanceCount = 3
  add(rings, RING_VERTEX, RING_FRAGMENT, light, { uAt: { value: new THREE.Vector3(PLACES[3].spot[0], 10, PLACES[3].spot[1]) } })

  // Glow
  const target = new THREE.WebGLRenderTarget(1, 1, { samples: 4, type: THREE.HalfFloatType })
  const composer = new EffectComposer(renderer, target)
  const bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), 0.5, 0.75, 0.16)
  composer.addPass(new RenderPass(scene, camera))
  composer.addPass(bloom)
  trash.push(target, composer, bloom)

  // Shaders are prepared in the background, so the page stays responsive and the city rises smoothly
  const glow = new THREE.Scene()
  const sheet = new THREE.PlaneGeometry(2, 2).deleteAttribute('normal')
  for (const m of [bloom.materialHighPassFilter, ...bloom.separableBlurMaterials, bloom.compositeMaterial, bloom.blendMaterial]) glow.add(new THREE.Mesh(sheet, m))
  await Promise.all([renderer.compileAsync(scene, camera), renderer.compileAsync(glow, camera)])

  /** How far along the main road each side road leaves it. */
  const turnings = PLACES.map((p) => {
    const from = new THREE.Vector3(p.road[0][0], 0, p.road[0][1])
    let best = 0
    roads[0].points.forEach((q, i) => { if (Math.hypot(q.x - from.x, q.z - from.z) < Math.hypot(roads[0].points[best].x - from.x, roads[0].points[best].z - from.z)) best = i })
    return best * roads[0].step
  })

  let width = 0, height = 0, quality = 1, pace = 16, before = 0, settled = performance.now() + 4000
  const resize = () => {
    if (canvas.clientWidth === width && Math.abs(canvas.clientHeight - height) < 1) return
    width = canvas.clientWidth
    height = canvas.clientHeight
    const ratio = Math.min(devicePixelRatio, 1.5) * quality
    composer.setPixelRatio(ratio)
    renderer.setPixelRatio(ratio)
    renderer.setSize(width, height, false)
    composer.setSize(width, height)
    // Glow is soft; half size looks the same and costs a quarter
    bloom.setSize((width * ratio) / 2, (height * ratio) / 2)
    camera.aspect = width / height
  }
  const adapt = () => {
    const now = performance.now(), took = now - before
    before = now
    if (took > 250) return
    pace += (Math.min(took, 50) - pace) * 0.06
    if (now < settled || pace < 21 || quality < 0.6) return
    quality *= 0.8
    pace = 16
    settled = now + 1200
    width = 0
  }

  const pointer = { x: 0, y: 0, sx: 0, sy: 0 }
  const errand = { to: 0, gone: 0, chosen: -1 }
  const lit = [0, 0, 0, 0]
  const eye = new THREE.Vector3(), aim = new THREE.Vector3(), spot = new THREE.Vector3()
  const smooth = (t: number) => t * t * (3 - 2 * t)
  const FROM = 62

  return {
    movePointer(x: number, y: number) {
      pointer.x = (x / innerWidth) * 2 - 1
      pointer.y = (y / innerHeight) * 2 - 1
    },
    /** Sends a light to one of the places, or back to visiting them all with -1. */
    visit(place: number) {
      if (place === errand.chosen) return
      errand.chosen = place
      if (place >= 0) { errand.to = place; errand.gone = Math.max(0, turnings[place] - FROM - 26) }
    },
    /** `dive` runs from 0, looking down on the city, to 1, down on its road. */
    frame(age: number, dive: number, dt: number, still: boolean) {
      if (dt) adapt()
      resize()
      u.uTime.value = still ? 6 : u.uTime.value + dt
      u.uRise.value = still ? 1 : Math.min(1, Math.max(0, age / 2.4))

      // One light at a time: down the main road, off at the turning, up to the door
      const side = roads[errand.to + 1].length
      if (!still && age > 2.2) errand.gone += dt * (errand.chosen >= 0 ? 62 : 38)
      const main = errand.gone + FROM, off = main - turnings[errand.to]
      u.uTurn.value = turnings[errand.to]
      const heads = u.uHead.value
      heads.fill(-1)
      if (!still && age > 2.2) {
        // Past the turning, what is left on the main road drains into the side road
        heads[0] = main
        if (off > 0) heads[errand.to + 1] = off
        if (off > side) lit[errand.to] = Math.max(lit[errand.to], Math.min(1, lit[errand.to] + dt * 6))
        if (off > side + 34) { errand.gone = Math.max(0, turnings[errand.chosen >= 0 ? errand.to : (errand.to + 1) % 4] - FROM - 40); if (errand.chosen < 0) errand.to = (errand.to + 1) % 4 }
      }
      lit.forEach((v, k) => { lit[k] = errand.chosen === k ? Math.min(1, v + dt * 5) : Math.max(0, v - dt * 0.9) })
      u.uLit.value.fromArray(lit)

      pointer.sx += (pointer.x - pointer.sx) * Math.min(1, dt * 3)
      pointer.sy += (pointer.y - pointer.sy) * Math.min(1, dt * 3)
      const t = smooth(dive), upright = width < height
      // From above: the city fills the right of the screen, or the top of an upright one
      eye.set(-58 + pointer.sx * 5, 74 - pointer.sy * 3, 92 + pointer.sx * 2.5)
      aim.set(upright ? 14 : -9.5, 0, upright ? 6 : -7.5)
      if (!still && dive > 0) {
        eye.lerp(spot.set(-34, 2.6, 24.6), t)
        aim.lerp(spot.set(10, 1.4, 2), Math.min(1, t * 1.25))
      }
      camera.position.copy(eye)
      camera.lookAt(aim)
      const framed = upright ? 0.62 : 1.6
      const wide = still ? 28 : 28 + 22 * t
      camera.fov = (Math.atan(Math.tan((wide * Math.PI) / 360) * Math.max(1, framed / (width / height))) * 360) / Math.PI
      // On a short window the city moves down, to keep its highest sign clear of the menu
      const down = upright ? 0 : Math.max(0, 184 - height * 0.218) * (still ? 1 : 1 - t)
      camera.setViewOffset(width, height, 0, -down, width, height)
      camera.updateMatrixWorld()
      composer.render(dt)
    },
    /** Where a place's label belongs on the page. */
    label(place: number) {
      const p = PLACES[place]
      spot.set(p.spot[0] + p.roof[0], p.roof[1], p.spot[1] + p.roof[2]).project(camera)
      return { x: ((spot.x + 1) * width) / 2, y: ((1 - spot.y) * height) / 2 }
    },
    destroy() { trash.forEach((t) => t.dispose()) },
  }
}
export type SiteMap = Awaited<ReturnType<typeof createMap>>
