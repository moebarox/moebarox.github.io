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
}

/** Precomputed per-vertex data for the CPU cloth wave on cape + trim. */
interface WavedMesh {
  geo: THREE.BufferGeometry
  base: Float32Array
  /** 0 at the shoulders → 1 at the hem, per vertex. */
  hang: Float32Array
  /** Angle around Y, per vertex — keeps cape and trim waving in sync. */
  angle: Float32Array
}

function prepareWave(geo: THREE.BufferGeometry, topY: number, height: number): WavedMesh {
  const pos = geo.attributes.position
  const base = new Float32Array(pos.array)
  const hang = new Float32Array(pos.count)
  const angle = new Float32Array(pos.count)
  for (let i = 0; i < pos.count; i++) {
    hang[i] = THREE.MathUtils.clamp((topY - pos.getY(i)) / height, 0, 1)
    angle[i] = Math.atan2(pos.getX(i), pos.getZ(i))
  }
  return { geo, base, hang, angle }
}

function applyWave(w: WavedMesh, t: number, speedK: number) {
  const pos = w.geo.attributes.position
  const amp = 0.03 + speedK * 0.12
  for (let i = 0; i < pos.count; i++) {
    const hang = w.hang[i]
    if (hang === 0) continue
    const a = w.angle[i]
    const ripple = Math.sin(t * 4 + a * 2.5 + hang * 3.2) * amp * hang
    // ripple radially (cloth billows in and out)…
    const dirX = Math.sin(a)
    const dirZ = Math.cos(a)
    pos.setX(i, w.base[i * 3] + dirX * ripple)
    // …and stream backwards with speed.
    pos.setZ(i, w.base[i * 3 + 2] + dirZ * ripple - speedK * hang * 0.28)
    pos.setY(i, w.base[i * 3 + 1] + Math.sin(t * 3.2 + a * 2) * 0.015 * hang)
  }
  pos.needsUpdate = true
  w.geo.computeVertexNormals()
}

export function createCharacter(): Character {
  const group = new THREE.Group()

  // Journey-style wanderer: dark round head with glowing eyes, red cape with
  // gold trim, cream robe and stubby legs beneath.
  const CAPE_TOP = 0.45 // local y of the cape cone's top vertex
  const CAPE_H = 0.9

  const face = new THREE.Mesh(
    new THREE.SphereGeometry(0.27, 16, 12),
    new THREE.MeshBasicMaterial({ color: PALETTE.faceDark }),
  )

  const eyeMat = new THREE.MeshBasicMaterial({ color: PALETTE.eyeGlow })
  const eyes: THREE.Mesh[] = []
  for (const side of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.06, 12, 10), eyeMat)
    eye.position.set(0.1 * side, 0, 0.25)
    eye.scale.set(1, 1, 0.5)
    eyes.push(eye)
  }

  const head = new THREE.Group()
  head.add(face, ...eyes)
  head.position.y = 1.16

  // Cape: an open flared cone (gap at the front so the robe shows through),
  // waved on the CPU. Cylinder/cone theta 0 sits on +z, so the gap is
  // centered on the facing direction.
  const gap = 0.8
  const capeGeo = new THREE.ConeGeometry(0.62, CAPE_H, 9, 4, true, gap / 2, Math.PI * 2 - gap)
  const capeMat = toon(PALETTE.capeRed, { flat: true })
  capeMat.side = THREE.DoubleSide
  const cape = new THREE.Mesh(capeGeo, capeMat)
  cape.position.y = 0.72
  const capeWave = prepareWave(capeGeo, CAPE_TOP, CAPE_H)

  // Gold trim band at the hem, waved with the same field so it stays attached.
  const trimGeo = new THREE.CylinderGeometry(
    0.585,
    0.63,
    0.07,
    9,
    1,
    true,
    gap / 2,
    Math.PI * 2 - gap,
  )
  trimGeo.translate(0, -0.415, 0) // sit at the cape's hem in cape-local space
  const trimMat = toon(PALETTE.gold, { flat: true })
  trimMat.side = THREE.DoubleSide
  const trim = new THREE.Mesh(trimGeo, trimMat)
  trim.position.y = 0.72
  const trimWave = prepareWave(trimGeo, CAPE_TOP, CAPE_H)

  const robe = new THREE.Mesh(
    new THREE.ConeGeometry(0.35, 0.78, 8),
    toon(PALETTE.robe, { flat: true }),
  )
  robe.position.y = 0.6

  const legMat = toon(PALETTE.leg)
  const legL = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.035, 0.24, 8), legMat)
  legL.position.set(-0.11, 0.12, 0.02)
  const legR = legL.clone()
  legR.position.x = 0.11

  // Gold ornaments: pendant at the chest, two diamonds down the back of the
  // cape (as in the reference sheet).
  const goldMat = toon(PALETTE.gold, { flat: true })
  const pendant = new THREE.Mesh(new THREE.OctahedronGeometry(0.08), goldMat)
  pendant.position.set(0, 0.88, 0.2)
  pendant.scale.set(0.8, 1.2, 0.5)
  const backDiamond1 = new THREE.Mesh(new THREE.OctahedronGeometry(0.05), goldMat)
  backDiamond1.position.set(0, 0.74, -0.32)
  backDiamond1.scale.set(0.8, 1.2, 0.3)
  const backDiamond2 = new THREE.Mesh(new THREE.OctahedronGeometry(0.045), goldMat)
  backDiamond2.position.set(0, 0.52, -0.44)
  backDiamond2.scale.set(0.8, 1.2, 0.3)

  const body = new THREE.Group()
  body.add(head, cape, trim, robe, legL, legR, pendant, backDiamond1, backDiamond2)
  group.add(body)

  // Soft light halo under the character (keeps the dreamy island glow).
  const halo = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: makeHaloTexture(),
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
  let braking = false // true while easing to a halt (e.g. pointer over UI), coasts on heading
  let nextBlink = 2.5
  let blinkT = -1
  const BLINK_DURATION = 0.14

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
      braking = false
    },
    stop() {
      // Don't snap the target to the current position — that would zero out
      // `dist` and freeze position on the spot. Instead coast forward on the
      // current heading while speed eases down, so it reads as a tween.
      braking = true
    },
    update(t, dt, reducedMotion) {
      const dx = target.x - position.x
      const dz = target.y - position.z
      const dist = Math.hypot(dx, dz)

      // Dynamic, tweened speed: proportional to how far the cursor is —
      // a nearby target is a stroll, a far one a rush — easing in from rest
      // and out on approach. Reduced motion keeps movement direct.
      const desiredSpeed = !braking && dist > 0.3 ? Math.min(WORLD.maxSpeed, dist * 1.5) : 0
      // Braking eases out more gradually than the normal accelerate/arrive
      // damping, so the halt reads as a deliberate glide, not a quick snap.
      const speedLambda = braking ? 3.5 : 7
      speed = reducedMotion
        ? desiredSpeed
        : THREE.MathUtils.damp(speed, desiredSpeed, speedLambda, dt)
      self.moving = speed > 0.02

      if (self.moving) {
        if (braking) {
          const step = speed * dt
          position.x += Math.sin(heading) * step
          position.z += Math.cos(heading) * step
        } else {
          const step = Math.min(speed * dt, dist)
          position.x += (dx / dist) * step
          position.z += (dz / dist) * step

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

        const rr = Math.hypot(position.x, position.z)
        if (rr > WORLD.walkRadius) {
          position.x *= WORLD.walkRadius / rr
          position.z *= WORLD.walkRadius / rr
        }
      }

      position.y = terrainHeight(position.x, position.z)
      group.position.copy(position)
      group.rotation.y = heading

      // Gliding motion: a gentle float that lifts and leans with speed.
      const speedK = Math.min(1, speed / WORLD.maxSpeed)
      const anim = reducedMotion ? 0 : 1
      const bob = Math.sin(t * 2.3) * 0.045 * anim
      body.position.y = 0.1 + bob + speedK * 0.12 * anim
      body.rotation.x = 0.65 * speedK * anim
      body.rotation.z = Math.sin(t * 1.7) * 0.02 * anim * (1 - speedK * 0.5)
      // Counter the forward lean so the face keeps reading while gliding.
      head.rotation.x = -0.45 - 0.16 * speedK * anim

      // Waving cape + matching trim.
      if (!reducedMotion) {
        applyWave(capeWave, t, speedK)
        applyWave(trimWave, t, speedK)
      }

      // Blink: squash the glowing eyes shut for a moment, at easy intervals.
      if (reducedMotion) {
        for (const eye of eyes) eye.scale.y = 1
      } else {
        if (blinkT < 0 && t > nextBlink) blinkT = 0
        if (blinkT >= 0) {
          blinkT += dt
          const k = Math.min(1, blinkT / BLINK_DURATION)
          const openness = Math.max(0.06, 1 - Math.sin(k * Math.PI))
          for (const eye of eyes) eye.scale.y = openness
          if (k >= 1) {
            blinkT = -1
            // occasional quick double-blink
            nextBlink = t + (Math.random() < 0.2 ? 0.25 : 2.2 + Math.random() * 3.5)
          }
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
