import * as THREE from 'three'
import { CURVE, boxes, type Kit } from './kit'

/**
 * A city beside the road. It rises out of the horizon as the visitor drives up, its windows come
 * on, and every skill is a lit sign on a roof of its own.
 */

export type Building = { x: number; at: number; width: number; depth: number; height: number; /** Signs stand on these, so they stay darker. */ plain?: boolean }
export type Board = { text: string; x: number; at: number; /** Height of the roof it stands on. */ roof: number; colour: string }

const TOWER_VERTEX = /* glsl */ `
${CURVE}
attribute vec4 aPlace;
attribute vec3 aForm;
uniform float uCity;
varying vec3 vN, vAt, vForm;
varying vec2 vWall;
varying float vFar, vAhead;
void main() {
  // Each one rises in its own time
  float rise = smoothstep(0., 1., clamp(uCity * 1.7 - aForm.z * .7, 0., 1.));
  vec3 p = vec3(position.x * aPlace.z, position.y * aForm.x * rise, position.z * aPlace.w);
  vN = normal;
  vForm = aForm;
  vAt = p;
  vWall = vec2(abs(normal.x) > .5 ? p.z : p.x, p.y);
  float s = aPlace.y - uDrive - p.z;
  vAhead = aPlace.y - uDrive;
  vec4 v = viewMatrix * vec4(road(s, vec2(aPlace.x + p.x, p.y)), 1.);
  vFar = -v.z;
  gl_Position = projectionMatrix * v;
}
`
const TOWER_FRAGMENT = /* glsl */ `
uniform float uGround, uCity;
varying vec3 vN, vAt, vForm;
varying vec2 vWall;
varying float vFar, vAhead;
float hash(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5); }
void main() {
  float seed = vForm.z * 97.;
  float roof = step(.5, vN.y);
  vec3 c = vec3(.026, .017, .015) * (abs(vN.x) > .5 ? 1.5 : 1.);
  // Street light on the lower walls
  c += vec3(.55, .22, .07) * exp(-vAt.y * .22) * .34;
  c += vec3(.10, .04, .016) * roof;
  if (roof < .5) {
    vec2 size = vec2(1.25 + fract(seed * 3.1) * .9, 2.9);
    vec2 cell = vWall / size + vec2(seed, 0.);
    vec2 id = floor(cell), f = fract(cell);
    vec2 px = fwidth(cell);
    float detail = smoothstep(.9, .3, max(px.x, px.y));
    vec2 pane = smoothstep(vec2(.14) - px, vec2(.14) + px, f) * smoothstep(vec2(.10) - px, vec2(.10) + px, 1. - f) * vec2(1., smoothstep(.3 - px.y, .3 + px.y, f.y));
    // More windows come on as the visitor gets closer
    float share = mix(.10, .42, smoothstep(170., 40., vAhead)) * (vForm.y > .5 ? .3 : 1.);
    // Some buildings keep whole floors lit
    float floorLit = step(.86, hash(vec2(id.y, seed))) * step(.55, fract(seed * 1.7));
    float on = max(step(1. - share, hash(id + seed)), floorLit);
    float some = hash(id.yx + seed * 2.);
    vec3 glass = mix(vec3(1., .50, .17), vec3(1., .83, .60), some * some) * (.25 + .75 * hash(id + 3.));
    c += glass * mix(share * .28, on * pane.x * pane.y, detail) * step(4.2, vAt.y) * (.45 + .55 * f.y) * .82;
    // Shop fronts
    float unit = floor(vWall.x / 4.2 + .5);
    float shop = step(vAt.y, 3.1) * step(.45, vAt.y) * smoothstep(.02, .05, abs(fract(vWall.x / 4.2) - .5));
    // Glazing bars, and light falling from the ceiling inside
    shop *= (.3 + .7 * smoothstep(.04, .10, abs(fract(vWall.x / 1.05) - .5))) * (.12 + .88 * pow(vAt.y / 3.1, 2.));
    vec3 inside = mix(vec3(1., .42, .12), vec3(1., .82, .58), hash(vec2(unit, seed)));
    c += inside * shop * .75 * step(.4, hash(vec2(unit, seed + 1.)));
    // A lit strip over some of them
    c += mix(inside, vec3(1., .2, .1), step(.6, hash(vec2(unit, seed + 4.)))) * smoothstep(.16, .08, abs(vAt.y - 3.5)) * step(.05, abs(fract(vWall.x / 4.2) - .5)) * step(.55, hash(vec2(unit, seed + 2.)));
    // A thin line of light along the parapet
    c += vec3(1., .30, .12) * smoothstep(.35, .1, vForm.x - vAt.y) * step(.7, fract(seed * 5.3)) * .7;
  }
  float haze = (1. - exp(-vFar * .0085)) * (.55 + .45 * exp(-vAt.y * .03));
  c = mix(c, vec3(.150, .056, .022), haze * .85) * uGround;
  gl_FragColor = vec4(c, smoothstep(0., .12, uCity) * smoothstep(3., 9., vFar));
  // What cannot be seen must not hide what is behind it
  if (gl_FragColor.a < .02) discard;
}
`

/** Boards share a frame of reference: `at` is the front of the sign, `foot` its lower edge. */
const BOARD = /* glsl */ `
${CURVE}
attribute vec4 aSpot;
attribute vec4 aBox;
attribute vec3 aHue;
uniform float uCity, uMirror;
varying vec3 vHue;
varying float vOn, vFar;
vec3 stand(vec3 p) {
  float s = aSpot.y - uDrive - p.z;
  float rise = smoothstep(0., 1., clamp(uCity * 1.7 - .35, 0., 1.));
  // Turned a little towards the road
  float turn = -sign(aSpot.x) * .20;
  vec2 q = vec2(p.x * cos(turn), p.x * -sin(turn));
  vec3 w = road(s - q.y, vec2(aSpot.x + q.x, aSpot.z * rise + p.y));
  w.y *= uMirror;
  return w;
}
float hash(float n) { return fract(sin(n * 91.7) * 4375.5); }
/** Dark from afar; the tubes stutter and catch as the visitor comes near. */
float power() {
  float t = (uDrive - (aSpot.y - 66. - aSpot.w * 5.)) / 7.;
  if (t <= 0.) return .05;
  if (t >= 1.) return 1.;
  return mix(.05, 1., step(.62 - t * .5, hash(floor(t * 13.) + aSpot.w * 50.)));
}
`
const FRAME_VERTEX = /* glsl */ `
${BOARD}
varying vec3 vN, vP;
void main() {
  vHue = aHue;
  vOn = power();
  vN = normal;
  bool leg = position.y < 0.;
  vec3 p = vec3(position.x * aBox.x, leg ? position.y * 1.1 : position.y * aBox.y, position.z);
  if (leg) p.x = sign(position.x) * (aBox.x * .36 + (abs(position.x) - .36) * 3.);
  vP = vec3(position.xy, 0.);
  vec4 v = viewMatrix * vec4(stand(p), 1.);
  vFar = -v.z;
  gl_Position = projectionMatrix * v;
}
`
const FRAME_FRAGMENT = /* glsl */ `
uniform float uGround;
varying vec3 vN, vP, vHue;
varying float vOn, vFar;
void main() {
  vec3 c = vec3(.030, .019, .017) + vHue * vOn * (vN.z > .5 ? .055 : .10) + vec3(.2, .08, .03) * abs(vN.x) * .3;
  c = mix(c, vec3(.150, .056, .022), (1. - exp(-vFar * .0085)) * .8);
  gl_FragColor = vec4(c * uGround, smoothstep(3., 9., vFar));
  // What cannot be seen must not hide what is behind it
  if (gl_FragColor.a < .02) discard;
}
`
const TUBE_VERTEX = /* glsl */ `
${BOARD}
attribute vec4 aCell;
attribute float aLayer;
varying vec2 vUv;
varying float vLayer;
void main() {
  vHue = aHue;
  vOn = power();
  vLayer = aLayer;
  vUv = aCell.xy + uv * aCell.zw;
  vec4 v = viewMatrix * vec4(stand(vec3((uv.x - .5) * aBox.x, uv.y * aBox.y, .25 + (1. - aLayer) * .5)), 1.);
  vFar = -v.z;
  gl_Position = projectionMatrix * v;
}
`
const TUBE_FRAGMENT = /* glsl */ `
uniform sampler2D uMap;
uniform float uGround, uMirror;
varying vec2 vUv;
varying vec3 vHue;
varying float vOn, vFar, vLayer;
void main() {
  float a = texture2D(uMap, vUv).a;
  float w = max(fwidth(a), .001);
  a = smoothstep(.5 - w, .5 + w, a);
  if (a < .02) discard;
  vec3 face = mix(vHue, vec3(1., .97, .92), .62);
  vec3 c = vLayer < .01 ? face : vHue * vHue * (.62 - vLayer * .35);
  c *= vOn;
  if (uMirror < 0.) gl_FragColor = vec4(c * a * .10 * uGround, 1.);
  else gl_FragColor = vec4(c, a * smoothstep(3., 9., vFar));
}
`
const HALO_VERTEX = /* glsl */ `
${BOARD}
varying vec2 vP, vHalf;
void main() {
  vHue = aHue;
  vOn = power();
  vHalf = aBox.xy * .5;
  vP = position.xy * (vHalf + 4.);
  vec4 v = viewMatrix * vec4(stand(vec3(vP.x, vP.y + vHalf.y, .9)), 1.);
  vFar = -v.z;
  gl_Position = projectionMatrix * v;
}
`
const HALO_FRAGMENT = /* glsl */ `
uniform float uGround;
varying vec2 vP, vHalf;
varying vec3 vHue;
varying float vOn, vFar;
void main() {
  float d = length(max(abs(vP) - vHalf + .3, 0.));
  float g = exp(-d * 1.15) * smoothstep(4., 2., d);
  gl_FragColor = vec4(vHue * g * .17 * vOn * uGround * smoothstep(4., 12., vFar), 1.);
}
`

const COLUMNS = 2, ROWS = 14, CELL_W = 1024, CELL_H = 146

/** Every sign drawn once on a shared sheet, each with a tube round the edge. */
function sheet(boards: Board[]) {
  const canvas = document.createElement('canvas')
  canvas.width = COLUMNS * CELL_W
  canvas.height = ROWS * CELL_H
  const ctx = canvas.getContext('2d')!
  ctx.font = "700 118px 'Barlow Condensed'"
  ctx.letterSpacing = '2px'
  ctx.fillStyle = ctx.strokeStyle = '#fff'
  ctx.lineWidth = 5
  const tall = CELL_H - 10
  const cells = boards.map((b, i) => {
    const x = (i % COLUMNS) * CELL_W + 5, y = Math.floor(i / COLUMNS) * CELL_H + 5
    const wide = Math.min(CELL_W - 12, ctx.measureText(b.text).width + 74)
    ctx.beginPath()
    ctx.roundRect(x + 4, y + 4, wide - 8, tall - 8, 20)
    ctx.stroke()
    ctx.fillText(b.text, x + 37, y + tall / 2 + 40, wide - 74)
    return { uv: [x / canvas.width, 1 - (y + tall) / canvas.height, wide / canvas.width, tall / canvas.height], ratio: wide / tall }
  })
  const map = new THREE.CanvasTexture(canvas)
  map.anisotropy = 8
  return { map, cells }
}

export function addCity({ keep, shader, add, light }: Kit, buildings: Building[], boards: Board[]) {
  const spread = (list: number[], size: number) => new THREE.InstancedBufferAttribute(new Float32Array(list), size)
  const solid = { transparent: true }

  const tower = keep(boxes(THREE, [[1, 1, 1, 0, 0.5, -0.5]]))
  tower.setAttribute('aPlace', spread(buildings.flatMap((b) => [b.x, b.at, b.width, b.depth]), 4))
  tower.setAttribute('aForm', spread(buildings.flatMap((b, i) => [b.height, b.plain ? 1 : 0, (i * 0.618) % 1]), 3))
  tower.instanceCount = buildings.length
  const meshes = [add(tower, shader(TOWER_VERTEX, TOWER_FRAGMENT, solid), 4)]

  const { map, cells } = sheet(boards)
  keep(map)
  const spots = boards.map((b, i) => [b.x, b.at, b.roof + 1, (i * 0.618) % 1])
  // Short names can stand taller; long ones stop at the width of their roof
  const sizes = cells.map(({ ratio }) => { const h = Math.min(3, 10.6 / ratio); return [h * ratio, h, 0, 0] })
  const hues = boards.map((b) => new THREE.Color(b.colour).convertLinearToSRGB().toArray())
  const dress = (shape: THREE.InstancedBufferGeometry, layers = 1) => {
    const each = (list: number[][]) => list.flatMap((v) => Array.from({ length: layers }, () => v).flat())
    shape.setAttribute('aSpot', spread(each(spots), 4))
    shape.setAttribute('aBox', spread(each(sizes), 4))
    shape.setAttribute('aHue', spread(each(hues), 3))
    shape.instanceCount = boards.length * layers
    return shape
  }

  const mirror = (v: number) => ({ uMirror: { value: v } })
  const frame = dress(keep(boxes(THREE, [[1, 1, 0.3, 0, 0.5, 0], [0.06, 1, 0.15, -0.36, -0.5, 0], [0.06, 1, 0.15, 0.36, -0.5, 0]])))
  meshes.push(add(frame, shader(FRAME_VERTEX, FRAME_FRAGMENT, solid, mirror(1)), 4))

  const plane = (width: number) => {
    const p = new THREE.PlaneGeometry(width, width)
    const shape = keep(new THREE.InstancedBufferGeometry())
    shape.index = p.index
    shape.setAttribute('position', p.attributes.position)
    shape.setAttribute('uv', p.attributes.uv)
    return shape
  }
  const LAYERS = 9
  const tube = dress(plane(1), LAYERS)
  tube.setAttribute('aCell', spread(cells.flatMap((c) => Array.from({ length: LAYERS }, () => c.uv).flat()), 4))
  // Back layers first, so the bright face is drawn last
  tube.setAttribute('aLayer', spread(boards.flatMap(() => Array.from({ length: LAYERS }, (_, i) => 1 - i / (LAYERS - 1))), 1))
  meshes.push(add(tube, shader(TUBE_VERTEX, TUBE_FRAGMENT, { ...light, depthTest: false, side: THREE.DoubleSide }, { uMap: { value: map }, ...mirror(-1) }), 2))
  meshes.push(add(tube, shader(TUBE_VERTEX, TUBE_FRAGMENT, solid, { uMap: { value: map }, ...mirror(1) }), 5))
  meshes.push(add(dress(plane(2)), shader(HALO_VERTEX, HALO_FRAGMENT, light, mirror(1)), 6))

  return {
    show(on: boolean) { for (const m of meshes) m.visible = on },
  }
}
