import * as THREE from 'three'
import { PALETTE, WORLD } from './palette'
import { toon } from './materials'
import { terrainHeight } from './world'

export interface Character {
  group: THREE.Group
  position: THREE.Vector3
  /** True while actually moving this frame. */
  moving: boolean
  setTarget(x: number, z: number): void
  /** Ease to a halt where it stands (e.g. the pointer moved onto UI). */
  stop(): void
  update(t: number, dt: number, reducedMotion: boolean): void
  /** Little celebratory hop when arriving at a point of interest. */
  hop(): void
}

export function createCharacter(): Character {
  const group = new THREE.Group()

  // Minimal paper-bag kid: a smiley bag-box head floating right on the body
  // (no neck), overalls torso, and detached floating hands and shoes —
  // no arms or legs connecting them.
  const bagMats = [
    toon(PALETTE.bag), // +x
    toon(PALETTE.bag), // -x
    toon(PALETTE.bag), // +y
    toon(PALETTE.bag), // -y
    (() => {
      const m = toon(0xffffff)
      m.map = makeFaceTexture()
      return m
    })(), // +z — the face
    toon(PALETTE.bag), // -z
  ]
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.56, 0.5), bagMats)
  head.position.y = 1.14

  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.46, 0.32), toon(PALETTE.overalls))
  torso.position.y = 0.52
  const shoulders = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.16, 0.36), toon(PALETTE.shirt))
  shoulders.position.y = 0.78
  const strapL = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.18, 0.34), toon(PALETTE.overalls))
  strapL.position.set(-0.16, 0.78, 0)
  const strapR = strapL.clone()
  strapR.position.x = 0.16
  const patch = new THREE.Mesh(
    new THREE.BoxGeometry(0.14, 0.12, 0.02),
    new THREE.MeshBasicMaterial({ color: 0xf2e2b8 }),
  )
  patch.position.set(0.1, 0.56, 0.17)

  const handGeo = new THREE.SphereGeometry(0.09, 10, 8)
  const handMat = toon(PALETTE.skin)
  const handL = new THREE.Mesh(handGeo, handMat)
  handL.position.set(-0.38, 0.5, 0)
  const handR = new THREE.Mesh(handGeo, handMat)
  handR.position.set(0.38, 0.5, 0)

  const shoeGeo = new THREE.BoxGeometry(0.17, 0.12, 0.28)
  const shoeMat = toon(PALETTE.shoe)
  const shoeL = new THREE.Mesh(shoeGeo, shoeMat)
  shoeL.position.set(-0.14, 0.06, 0.02)
  const shoeR = new THREE.Mesh(shoeGeo, shoeMat)
  shoeR.position.set(0.14, 0.06, 0.02)

  const body = new THREE.Group()
  body.add(head, torso, shoulders, strapL, strapR, patch, handL, handR)
  group.add(body, shoeL, shoeR)

  // Soft light halo under the character (keeps the dreamy island glow).
  const haloTex = makeHaloTexture()
  const halo = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: haloTex,
      color: PALETTE.glow,
      transparent: true,
      opacity: 0.55,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  )
  halo.scale.setScalar(1.6)
  halo.position.y = 0.35
  group.add(halo)

  group.traverse((o) => {
    if (o instanceof THREE.Mesh) o.castShadow = true
  })

  const position = new THREE.Vector3(0, 0, 4)
  const target = new THREE.Vector2(0, 4)
  let heading = 0
  let speed = 0 // current speed, tweened toward the desired speed
  let hopT = -1
  let walkPhase = 0

  const self: Character = {
    group,
    position,
    moving: false,
    setTarget(x, z) {
      // Clamp targets to the walkable disc so the shoreline stays a wall.
      const r = Math.hypot(x, z)
      if (r > WORLD.walkRadius) {
        x = (x / r) * WORLD.walkRadius
        z = (z / r) * WORLD.walkRadius
      }
      target.set(x, z)
    },
    stop() {
      target.set(position.x, position.z)
    },
    hop() {
      hopT = 0
    },
    update(t, dt, reducedMotion) {
      const dx = target.x - position.x
      const dz = target.y - position.z
      const dist = Math.hypot(dx, dz)
      self.moving = dist > 0.3

      // Tweened speed: ease in from rest, ease out on approach. Reduced
      // motion keeps movement direct/constant instead of eased.
      const desiredSpeed = self.moving ? Math.min(WORLD.walkSpeed, dist * 3.5) : 0
      speed = reducedMotion ? desiredSpeed : THREE.MathUtils.damp(speed, desiredSpeed, 7, dt)

      if (self.moving) {
        const step = Math.min(speed * dt, dist)
        position.x += (dx / dist) * step
        position.z += (dz / dist) * step

        const rr = Math.hypot(position.x, position.z)
        if (rr > WORLD.walkRadius) {
          position.x *= WORLD.walkRadius / rr
          position.z *= WORLD.walkRadius / rr
        }

        const desired = Math.atan2(dx, dz)
        if (reducedMotion) {
          heading = desired
        } else {
          let diff = desired - heading
          while (diff > Math.PI) diff -= Math.PI * 2
          while (diff < -Math.PI) diff += Math.PI * 2
          heading += diff * Math.min(1, dt * 10)
        }
      }

      position.y = terrainHeight(position.x, position.z)
      group.position.copy(position)
      group.rotation.y = heading

      // Walk cycle — amplitude follows the tweened speed, so steps fade in
      // and out smoothly with the movement easing.
      const speedK = Math.min(1, speed / WORLD.walkSpeed)
      const anim = reducedMotion ? 0 : 1
      const amp = speedK * anim
      if (amp > 0.03) {
        walkPhase += dt * 11 * Math.max(speedK, 0.25)
        const swing = Math.sin(walkPhase)
        body.position.y = Math.abs(swing) * 0.08 * amp
        body.rotation.x = 0.09 * amp
        head.rotation.z = Math.sin(walkPhase * 0.5) * 0.05 * amp
        shoeL.position.z = 0.02 + swing * 0.17 * amp
        shoeR.position.z = 0.02 - swing * 0.17 * amp
        shoeL.position.y = 0.06 + Math.max(0, swing) * 0.1 * amp
        shoeR.position.y = 0.06 + Math.max(0, -swing) * 0.1 * amp
        // detached hands swing opposite the feet
        handL.position.z = -swing * 0.12 * amp
        handR.position.z = swing * 0.12 * amp
      } else {
        const idle = reducedMotion ? 0 : Math.sin(t * 2) * 0.03
        body.position.y = idle
        body.rotation.x = 0
        head.rotation.z = reducedMotion ? 0 : Math.sin(t * 1.3) * 0.02
        shoeL.position.set(-0.14, 0.06, 0.02)
        shoeR.position.set(0.14, 0.06, 0.02)
        handL.position.set(-0.38, 0.5 + idle * 0.5, 0)
        handR.position.set(0.38, 0.5 + idle * 0.5, 0)
      }

      if (hopT >= 0) {
        hopT += dt * 3
        if (hopT >= 1) {
          hopT = -1
        } else {
          body.position.y += Math.sin(hopT * Math.PI) * 0.35 * anim
        }
      }

      halo.material.opacity = 0.45 + (reducedMotion ? 0 : Math.sin(t * 2.4) * 0.12)
    },
  }
  return self
}

/** The bag's smiley face, drawn in chunky pixels (reference: paper-bag kid). */
function makeFaceTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas')
  c.width = c.height = 64
  const ctx = c.getContext('2d')!
  const px = (x: number, y: number, w: number, h: number) => ctx.fillRect(x, y, w, h)

  ctx.fillStyle = `#${PALETTE.bag.toString(16).padStart(6, '0')}`
  px(0, 0, 64, 64)

  ctx.fillStyle = `#${PALETTE.bagInk.toString(16).padStart(6, '0')}`
  // eyebrows (gentle arcs)
  px(14, 16, 4, 3)
  px(17, 14, 8, 3)
  px(24, 16, 4, 3)
  px(36, 16, 4, 3)
  px(39, 14, 8, 3)
  px(46, 16, 4, 3)
  // left eye: open dot
  px(18, 26, 6, 7)
  // right eye: happy closed arc (^)
  px(39, 29, 3, 3)
  px(42, 26, 4, 3)
  px(45, 29, 3, 3)
  // smile (wide U)
  px(18, 38, 3, 4)
  px(21, 42, 3, 3)
  px(24, 45, 16, 3)
  px(40, 42, 3, 3)
  px(43, 38, 3, 4)
  // blush
  ctx.fillStyle = `#${PALETTE.blushPink.toString(16).padStart(6, '0')}`
  px(8, 34, 7, 5)
  px(49, 34, 7, 5)

  const tex = new THREE.CanvasTexture(c)
  tex.magFilter = THREE.NearestFilter // keep the pixel-art crispness
  tex.colorSpace = THREE.SRGBColorSpace
  return tex
}

function makeHaloTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas')
  c.width = c.height = 128
  const ctx = c.getContext('2d')!
  const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64)
  g.addColorStop(0, 'rgba(255,240,200,0.9)')
  g.addColorStop(0.4, 'rgba(255,230,180,0.35)')
  g.addColorStop(1, 'rgba(255,230,180,0)')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, 128, 128)
  return new THREE.CanvasTexture(c)
}
