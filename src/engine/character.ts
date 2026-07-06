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
  onStep: (() => void) | null
}

export function createCharacter(): Character {
  const group = new THREE.Group()

  // Chibi wanderer: cape cone + big head + hood, Sky-child proportions.
  const cape = new THREE.Mesh(new THREE.ConeGeometry(0.42, 0.95, 12), toon(PALETTE.cape))
  cape.position.y = 0.55
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.34, 20, 16), toon(PALETTE.skin))
  head.position.y = 1.2
  const hood = new THREE.Mesh(
    new THREE.SphereGeometry(0.37, 20, 16, 0, Math.PI * 2, 0, Math.PI * 0.55),
    toon(PALETTE.hair),
  )
  hood.position.y = 1.24
  const eyeGeo = new THREE.SphereGeometry(0.045, 8, 6)
  const eyeMat = new THREE.MeshBasicMaterial({ color: 0x2e2840 })
  const eyeL = new THREE.Mesh(eyeGeo, eyeMat)
  eyeL.position.set(-0.12, 1.2, 0.3)
  const eyeR = eyeL.clone()
  eyeR.position.x = 0.12
  const blushMat = new THREE.MeshBasicMaterial({ color: 0xf4a8a8 })
  const blushGeo = new THREE.SphereGeometry(0.035, 8, 6)
  const blushL = new THREE.Mesh(blushGeo, blushMat)
  blushL.position.set(-0.2, 1.12, 0.26)
  const blushR = blushL.clone()
  blushR.position.x = 0.2
  const footGeo = new THREE.SphereGeometry(0.11, 10, 8)
  const footMat = toon(PALETTE.hair)
  const footL = new THREE.Mesh(footGeo, footMat)
  footL.position.set(-0.14, 0.08, 0)
  const footR = new THREE.Mesh(footGeo, footMat)
  footR.position.set(0.14, 0.08, 0)

  const body = new THREE.Group()
  body.add(cape, head, hood, eyeL, eyeR, blushL, blushR)
  group.add(body, footL, footR)

  // Soft light halo under the character (Sky-style glow).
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
  let stepPhasePrev = 0
  let walkPhase = 0

  const self: Character = {
    group,
    position,
    moving: false,
    onStep: null,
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

      // Procedural animation — amplitude scales with the tweened speed so the
      // walk cycle ramps up/down instead of snapping.
      const speedK = Math.min(1, speed / WORLD.walkSpeed)
      const walkAmp = reducedMotion ? 0 : speedK
      if (self.moving || speedK > 0.05) {
        walkPhase += dt * 11 * Math.max(speedK, 0.2)
        body.position.y = Math.abs(Math.sin(walkPhase)) * 0.07 * walkAmp
        body.rotation.x = 0.1 * walkAmp
        footL.position.z = Math.sin(walkPhase) * 0.16 * walkAmp
        footR.position.z = -Math.sin(walkPhase) * 0.16 * walkAmp
        footL.position.y = 0.08 + Math.max(0, Math.sin(walkPhase)) * 0.09 * walkAmp
        footR.position.y = 0.08 + Math.max(0, -Math.sin(walkPhase)) * 0.09 * walkAmp
        // Footstep event on each foot-fall (phase wrap).
        const stepPhase = Math.floor(walkPhase / Math.PI)
        if (stepPhase !== stepPhasePrev && speedK > 0.3) {
          stepPhasePrev = stepPhase
          self.onStep?.()
        }
      } else {
        const idle = reducedMotion ? 0 : Math.sin(t * 2) * 0.03
        body.position.y = idle
        body.rotation.x = 0
        footL.position.set(-0.14, 0.08, 0)
        footR.position.set(0.14, 0.08, 0)
      }

      if (hopT >= 0) {
        hopT += dt * 3
        if (hopT >= 1) {
          hopT = -1
        } else {
          body.position.y += Math.sin(hopT * Math.PI) * 0.35 * (reducedMotion ? 0 : 1)
        }
      }

      halo.material.opacity = 0.45 + (reducedMotion ? 0 : Math.sin(t * 2.4) * 0.12)
    },
  }
  return self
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
