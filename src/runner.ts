import * as THREE from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'

/**
 * Someone running the road at night. They are lit the way a camera would catch them: dark against
 * the traffic, rimmed by headlights on one side and tail lights on the other, with reflective
 * strips, and lights on their wrists and ankles that draw through the long exposure.
 */

const VERTEX = /* glsl */ `
#include <common>
#include <skinning_pars_vertex>
uniform float uMirror, uMiddle;
uniform vec2 uTall;
varying vec3 vNormalW, vRest, vWorld;
varying float vJacket;

/** Half width and half depth of the jacket at a height, as shares of the body's height. */
vec2 jacket(float up) {
  vec2 hem = vec2(.092, .068), waist = vec2(.084, .060), chest = vec2(.104, .070), collar = vec2(.046, .042);
  vec2 r = mix(hem, waist, smoothstep(.49, .60, up));
  r = mix(r, chest, smoothstep(.60, .72, up));
  return mix(r, collar, smoothstep(.775, .858, up));
}

void main() {
  #include <beginnormal_vertex>
  // The model underneath is a jointed figure. A jacket over the torso hides the joints.
  vec3 rest = (bindMatrix * vec4(position, 1.)).xyz;
  float tall = uTall.y - uTall.x;
  float up = (rest.y - uTall.x) / tall;
  vec2 d = vec2(rest.x, rest.z - uMiddle) / tall;
  vec2 size = jacket(up);
  float torso = smoothstep(.478, .492, up) * smoothstep(.862, .85, up) * smoothstep(.142, .112, abs(d.x));
  float inside = length(d / size);
  vec2 worn = d / max(inside, .05);
  // A few soft folds so it does not look like a tube
  worn *= 1. + .018 * sin(up * 95. + d.x * 30.) * smoothstep(.70, .52, up);
  vec2 out_ = mix(d, worn, torso);
  rest.x = out_.x * tall;
  rest.z = out_.y * tall + uMiddle;
  vec3 round_ = normalize(vec3(d.x / (size.x * size.x), 0., d.y / (size.y * size.y)) + vec3(0., (smoothstep(.76, .85, up) * .9 - .12) / size.x, 0.));
  objectNormal = normalize(mix(objectNormal, round_, torso));
  vJacket = torso;
  #include <skinbase_vertex>
  #include <skinnormal_vertex>
  vec3 transformed = (inverse(bindMatrix) * vec4(rest, 1.)).xyz;
  vRest = (bindMatrix * vec4(position, 1.)).xyz;
  #include <skinning_vertex>
  vec4 world = modelMatrix * vec4(transformed, 1.);
  vNormalW = normalize(mat3(modelMatrix) * objectNormal);
  world.y *= uMirror;
  vNormalW.y *= uMirror;
  vWorld = world.xyz;
  gl_Position = projectionMatrix * viewMatrix * world;
}
`
const FRAGMENT = /* glsl */ `
uniform float uMirror, uShow, uFacing;
uniform vec2 uTall;
varying vec3 vNormalW, vRest, vWorld;
varying float vJacket;
void main() {
  vec3 n = normalize(vNormalW);
  vec3 eye = normalize(cameraPosition - vWorld);
  float up = (vRest.y - uTall.x) / (uTall.y - uTall.x);
  float across = abs(vRest.x) / (uTall.y - uTall.x);
  float shoe = smoothstep(.055, .045, up);
  // Nearly a silhouette: the traffic behind and beside them does the drawing
  vec3 cloth = mix(vec3(.030, .020, .020), vec3(.075, .038, .024), vJacket);
  cloth = mix(cloth, vec3(.34, .27, .21), shoe);
  // Oncoming headlights from ahead on the right, tail lights on the left, sodium lamps above
  float edge = pow(1. - max(dot(n, eye), 0.), 3.2);
  vec3 white = vec3(1., .86, .68) * (max(dot(n, normalize(vec3(.75, .15, -.55))), 0.) * 1.1 + edge * smoothstep(-.3, .6, n.x) * 14.);
  vec3 red = vec3(1., .20, .08) * (max(dot(n, normalize(vec3(-.85, .05, .1))), 0.) * 1.2 + edge * smoothstep(-.3, .6, -n.x) * 14.);
  vec3 lamp = vec3(1., .55, .22) * pow(max(n.y, 0.), 2.) * (1.2 + edge * 6.);
  vec3 front = vec3(1., .72, .46) * max(n.z, 0.) * uFacing;
  vec3 c = cloth * (white + red + lamp + front) + edge * (white + red) * .06;
  // Reflective strips
  float strip = smoothstep(.007, .004, abs(up - .69)) * step(.5, vJacket) + smoothstep(.006, .003, abs(up - .535)) * step(.5, vJacket);
  strip += smoothstep(.008, .005, abs(up - .10)) + smoothstep(.007, .004, abs(across - .33)) * step(.6, up);
  c = mix(c, vec3(1., .95, .86), clamp(strip, 0., 1.) * .92);
  if (uMirror < 0.) c *= .22 * exp(vWorld.y * .9);
  gl_FragColor = vec4(c, uShow);
}
`
const TRAIL_VERTEX = /* glsl */ `
attribute vec2 aEdge;
varying vec2 vEdge;
void main() { vEdge = aEdge; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); }
`
const TRAIL_FRAGMENT = /* glsl */ `
uniform vec3 uColour;
uniform float uShow;
varying vec2 vEdge;
void main() {
  float v = abs(vEdge.x);
  float fade = pow(1. - vEdge.y, 1.6);
  gl_FragColor = vec4((uColour * exp(-v * v * 5.) * .5 + vec3(1., .9, .75) * exp(-v * v * 60.)) * fade * uShow, 1.);
}
`

const STEPS = 34

export type Place = {
  /** Across the road, distance ahead of the camera, height in metres, and which way they face. */
  x: number; s: number; tall: number; turn: number
  /** 0 hidden, 1 shown. */
  show: number
  /** 0 standing, 1 running. */
  run: number
}

export async function createRunner(scene: THREE.Scene, prepare: (group: THREE.Object3D) => Promise<unknown>) {
  const gltf = await new GLTFLoader().loadAsync('/runner.glb')
  const body = gltf.scene
  const uniforms = { uShow: { value: 0 }, uFacing: { value: 0.1 }, uTall: { value: new THREE.Vector2(0, 1.8) }, uMiddle: { value: 0 } }
  const skins: THREE.SkinnedMesh[] = []
  body.traverse((o) => { if ((o as THREE.SkinnedMesh).isSkinnedMesh) skins.push(o as THREE.SkinnedMesh) })
  body.updateMatrixWorld(true)
  const box = new THREE.Box3()
  const spot = new THREE.Vector3()
  for (const skin of skins) {
    const at = skin.geometry.attributes.position
    for (let i = 0; i < at.count; i += 3) box.expandByPoint(spot.fromBufferAttribute(at, i).applyMatrix4(skin.bindMatrix))
  }
  uniforms.uTall.value.set(box.min.y, box.max.y)
  // Where the spine runs, front to back
  const chest = new THREE.Box3()
  for (const skin of skins) {
    const at = skin.geometry.attributes.position
    for (let i = 0; i < at.count; i++) {
      spot.fromBufferAttribute(at, i).applyMatrix4(skin.bindMatrix)
      const up = (spot.y - box.min.y) / (box.max.y - box.min.y)
      if (up > 0.55 && up < 0.75 && Math.abs(spot.x) < 0.1 * (box.max.y - box.min.y)) chest.expandByPoint(spot)
    }
  }
  uniforms.uMiddle.value = (chest.min.z + chest.max.z) / 2
  const natural = new THREE.Box3().setFromObject(body, true).getSize(spot).y || 1.8

  const real = new THREE.ShaderMaterial({ vertexShader: VERTEX, fragmentShader: FRAGMENT, transparent: true, uniforms: { ...uniforms, uMirror: { value: 1 } } })
  const mirrored = new THREE.ShaderMaterial({ vertexShader: VERTEX, fragmentShader: FRAGMENT, transparent: true, blending: THREE.AdditiveBlending, depthTest: false, depthWrite: false, side: THREE.BackSide, uniforms: { ...uniforms, uMirror: { value: -1 } } })
  for (const skin of skins) {
    skin.material = real
    skin.frustumCulled = false
    skin.renderOrder = 7
    const twin = new THREE.SkinnedMesh(skin.geometry, mirrored)
    twin.bind(skin.skeleton, skin.bindMatrix)
    twin.frustumCulled = false
    twin.renderOrder = 2
    skin.parent!.add(twin)
    twin.position.copy(skin.position)
    twin.quaternion.copy(skin.quaternion)
    twin.scale.copy(skin.scale)
  }
  const holder = new THREE.Group()
  holder.add(body)
  const group = new THREE.Group()
  group.add(holder)

  const mixer = new THREE.AnimationMixer(body)
  const clip = (name: string) => {
    const action = mixer.clipAction(THREE.AnimationClip.findByName(gltf.animations, name)!)
    action.play()
    return action
  }
  const running = clip('run')
  const idle = clip('idle')

  // Lights on both wrists and both ankles
  const bones = ['LeftHand', 'RightHand', 'LeftFoot', 'RightFoot'].map((n) => {
    let found: THREE.Object3D | undefined
    body.traverse((o) => { if (o.name.replace(/^mixamorig:?/, '') === n) found = o })
    return found!
  })
  const colours = ['#ff9a35', '#ff9a35', '#ff3524', '#ff3524']
  const trails = bones.map((bone, k) => {
    const geometry = new THREE.BufferGeometry()
    const place = new Float32Array((STEPS + 1) * 6)
    const edge = new Float32Array((STEPS + 1) * 4)
    const index: number[] = []
    for (let i = 0; i <= STEPS; i++) {
      edge.set([-1, i / STEPS, 1, i / STEPS], i * 4)
      if (i < STEPS) index.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2)
    }
    geometry.setAttribute('position', new THREE.BufferAttribute(place, 3).setUsage(THREE.DynamicDrawUsage))
    geometry.setAttribute('aEdge', new THREE.BufferAttribute(edge, 2))
    geometry.setIndex(index)
    const material = new THREE.ShaderMaterial({
      vertexShader: TRAIL_VERTEX, fragmentShader: TRAIL_FRAGMENT, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
      uniforms: { uColour: { value: new THREE.Color(colours[k]).convertLinearToSRGB() }, uShow: { value: 0 } },
    })
    const mesh = new THREE.Mesh(geometry, material)
    mesh.frustumCulled = false
    mesh.renderOrder = 6
    group.add(mesh)
    return { bone, geometry, material, mesh, place, past: [] as THREE.Vector3[] }
  })

  await prepare(group)
  scene.add(group)

  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), side = new THREE.Vector3()
  let clock = 0
  let pace = 1
  let wasAt = 0

  return {
    /** `ground` is where the feet are; `hurry` speeds the legs up while the page scrolls. */
    frame(place: Place, ground: { x: number; y: number; z: number }, hurry: number, camera: THREE.Camera, dt: number) {
      const shown = place.show > 0.01
      holder.visible = shown
      trails.forEach((t) => (t.mesh.visible = shown && place.run > 0.05))
      if (!shown) {
        trails.forEach((t) => (t.past.length = 0))
        return
      }
      uniforms.uShow.value = place.show
      uniforms.uFacing.value = 0.1 + (1 - place.run) * 0.75
      const size = place.tall / natural
      holder.position.set(ground.x, ground.y, ground.z)
      holder.scale.setScalar(size)
      // The model faces the camera; running up the road means turning away from it
      holder.rotation.y = place.turn
      pace += (1 + Math.min(1.1, hurry) - pace) * Math.min(1, dt * 5)
      running.setEffectiveWeight(place.run)
      idle.setEffectiveWeight(1 - place.run)
      running.setEffectiveTimeScale(pace)
      mixer.update(dt)
      holder.updateMatrixWorld(true)

      // Everything behind them slides back along the road at their own pace
      const back = dt * 5.2 * pace * place.tall * 0.55
      const jumped = Math.abs(ground.x - wasAt) > 1.5
      wasAt = ground.x
      clock += dt
      const sample = clock > 1 / 60
      if (sample) clock = 0
      for (const t of trails) {
        t.bone.getWorldPosition(a)
        if (jumped || !t.past.length) t.past = Array.from({ length: STEPS + 1 }, () => a.clone())
        t.past.forEach((p) => {
          p.z += Math.cos(place.turn - Math.PI) * back
          p.x += Math.sin(place.turn - Math.PI) * back
        })
        if (sample) t.past.unshift(t.past.pop()!.copy(a))
        else t.past[0].copy(a)
        for (let i = 0; i <= STEPS; i++) {
          const p = t.past[i]
          b.copy(t.past[Math.min(STEPS, i + 1)]).sub(t.past[Math.max(0, i - 1)])
          c.copy(camera.position).sub(p)
          b.cross(c)
          if (b.lengthSq() > 1e-9) b.normalize()
          // Keep the ribbon from flipping over where the hand turns back
          if (i && b.dot(side) < 0) b.negate()
          if (i) b.lerp(side, 0.6).normalize()
          side.copy(b)
          b.multiplyScalar(0.055 * place.tall * (1 - i / STEPS * 0.5))
          t.place.set([p.x - b.x, p.y - b.y, p.z - b.z, p.x + b.x, p.y + b.y, p.z + b.z], i * 6)
        }
        t.geometry.attributes.position.needsUpdate = true
        t.material.uniforms.uShow.value = place.show * place.run * 0.9
      }
    },
    destroy() {
      mixer.stopAllAction()
      skins.forEach((s) => s.geometry.dispose())
      trails.forEach((t) => { t.geometry.dispose(); t.material.dispose() })
      real.dispose()
      mirrored.dispose()
    },
  }
}
export type Runner = Awaited<ReturnType<typeof createRunner>>
