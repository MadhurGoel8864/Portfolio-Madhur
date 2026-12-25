import type * as THREE from 'three'

/** What every part of the road shares: its length, its curve, and where its lamps stand. */

export const RANGE = 230
export const LAMP_EVERY = 44
export const LAMP_PHASE = 38

/** Anything placed with `road` follows the bends: `s` metres ahead, `lane` metres across and up. */
export const CURVE = /* glsl */ `
uniform float uBend, uWave, uHill, uDrive;
vec3 road(float s, vec2 lane) {
  float f = max(s, 0.);
  float x = uBend * f * f * .001 + uWave * (sin(s * .043 + 1.2) - sin(1.2));
  float y = uHill * f * f * .001;
  return vec3(lane.x + x, lane.y + y, -s);
}
`

export type Kit = {
  keep<T extends { dispose(): void }>(thing: T): T
  shader(vertex: string, fragment: string, extra?: THREE.ShaderMaterialParameters, own?: Record<string, THREE.IUniform>): THREE.ShaderMaterial
  add(geometry: THREE.BufferGeometry, material: THREE.Material, order: number): THREE.Mesh
  light: THREE.ShaderMaterialParameters
}

/** Merges boxes, given as [width, height, depth, x, y, z] centres, into one shape. */
export function boxes(three: typeof THREE, list: number[][]) {
  const position: number[] = [], normal: number[] = []
  for (const [w, h, d, x, y, z] of list) {
    const box = new three.BoxGeometry(w, h, d).translate(x, y, z).toNonIndexed()
    position.push(...box.attributes.position.array)
    normal.push(...box.attributes.normal.array)
  }
  const shape = new three.InstancedBufferGeometry()
  shape.setAttribute('position', new three.Float32BufferAttribute(position, 3))
  shape.setAttribute('normal', new three.Float32BufferAttribute(normal, 3))
  return shape
}
