import * as THREE from 'three'
import type { Engine, EngineOptions } from './types'
import { PALETTE, WORLD } from './palette'
import { createWorld } from './world'
import { createCharacter } from './character'
import { createHotspotsFx } from './hotspotsFx'
import { createParticles } from './particles'
import { createAudio } from './audio'
import { createPostFx, type PostFx } from './postfx'

export function createEngine(opts: EngineOptions): Engine {
  const { canvas, hotspots, callbacks } = opts
  let lite = opts.lite
  let reducedMotion = opts.reducedMotion
  let interactive = opts.interactive
  let paused = false
  let disposed = false

  // --- Renderer / scene / camera -------------------------------------------
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    powerPreference: 'high-performance',
  })
  renderer.toneMapping = THREE.ACESFilmicToneMapping
  renderer.toneMappingExposure = 1.05

  const scene = new THREE.Scene()
  scene.fog = new THREE.Fog(PALETTE.fog, 34, 95)

  const camera = new THREE.PerspectiveCamera(38, 1, 0.5, 300)

  // --- Lights ----------------------------------------------------------------
  const hemi = new THREE.HemisphereLight(PALETTE.hemiSky, PALETTE.hemiGround, 0.9)
  scene.add(hemi)
  const sun = new THREE.DirectionalLight(PALETTE.sun, 1.7)
  sun.position.set(-14, 22, 10)
  sun.shadow.mapSize.set(1024, 1024)
  sun.shadow.camera.left = -28
  sun.shadow.camera.right = 28
  sun.shadow.camera.top = 28
  sun.shadow.camera.bottom = -28
  sun.shadow.camera.far = 70
  sun.shadow.bias = -0.002
  scene.add(sun)
  const rim = new THREE.DirectionalLight(0xbfd9ff, 0.5) // cool fill from behind
  rim.position.set(12, 10, -14)
  scene.add(rim)

  // --- World / actors ---------------------------------------------------------
  const world = createWorld(hotspots)
  scene.add(world.group)
  const character = createCharacter()
  scene.add(character.group)
  const fx = createHotspotsFx(hotspots)
  scene.add(fx.group)
  const particles = createParticles()
  scene.add(particles.group)
  const audio = createAudio()

  // --- Quality ----------------------------------------------------------------
  let postfx: PostFx | null = null

  function applyQuality() {
    // Every post-fx pass runs per pixel, so a full 2x retina buffer roughly
    // doubles GPU work over 1.5x for no visible gain under the tilt-shift blur.
    renderer.setPixelRatio(Math.min(devicePixelRatio, lite ? 1 : 1.5))
    const shadows = !lite
    if (renderer.shadowMap.enabled !== shadows) {
      renderer.shadowMap.enabled = shadows
      renderer.shadowMap.type = THREE.PCFSoftShadowMap
      // Refreshed on demand in frame(): the island is static, only the
      // character and a few floating props move.
      renderer.shadowMap.autoUpdate = false
      renderer.shadowMap.needsUpdate = true
      scene.traverse((o) => {
        if (o instanceof THREE.Mesh) {
          const mats = Array.isArray(o.material) ? o.material : [o.material]
          for (const m of mats) m.needsUpdate = true
        }
      })
    }
    sun.castShadow = shadows
    if (lite) {
      postfx?.dispose()
      postfx = null
    } else if (!postfx) {
      postfx = createPostFx(renderer, scene, camera, canvas.clientWidth, canvas.clientHeight)
    }
    particles.setDensity(!lite)
    world.setLite(lite)
    resize()
  }

  // --- Sizing -------------------------------------------------------------------
  function resize() {
    const w = window.innerWidth
    const h = window.innerHeight
    renderer.setSize(w, h, false)
    camera.aspect = w / h
    camera.updateProjectionMatrix()
    postfx?.setSize(w, h)
    // Resizing clears the canvas: redraw once even while paused behind a modal.
    pausedFrameDrawn = false
  }
  window.addEventListener('resize', resize)

  // --- Input: cursor / touch → ground-plane target -------------------------------
  const raycaster = new THREE.Raycaster()
  const groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0)
  const ndc = new THREE.Vector2()
  const hitPoint = new THREE.Vector3()
  let pointerActive = false
  let firstMoveFired = false

  function pointToTarget(clientX: number, clientY: number) {
    if (paused || !interactive) return
    ndc.set((clientX / window.innerWidth) * 2 - 1, -(clientY / window.innerHeight) * 2 + 1)
    raycaster.setFromCamera(ndc, camera)
    if (raycaster.ray.intersectPlane(groundPlane, hitPoint)) {
      character.setTarget(hitPoint.x, hitPoint.z)
      if (!firstMoveFired) {
        firstMoveFired = true
        callbacks.onFirstMove()
      }
    }
  }

  function onPointerMove(e: PointerEvent) {
    // On touch devices there is no persistent cursor: only steer while a
    // finger is down (tap or drag). With a mouse, steer continuously.
    if (e.pointerType === 'touch' && !pointerActive) return
    // Hovering UI (settings, menus, prompts) halts the character instead of
    // steering it toward whatever lies underneath the widget.
    if (e.target !== canvas) {
      character.stop()
      return
    }
    pointToTarget(e.clientX, e.clientY)
  }
  function onPointerDown(e: PointerEvent) {
    if (e.target !== canvas) return
    pointerActive = true
    pointToTarget(e.clientX, e.clientY)
  }
  function onPointerUp() {
    pointerActive = false
  }
  window.addEventListener('pointermove', onPointerMove)
  window.addEventListener('pointerdown', onPointerDown)
  window.addEventListener('pointerup', onPointerUp)

  // --- Hotspot triggering ----------------------------------------------------------
  // The zone the character currently stands in; must leave (with hysteresis)
  // before the same zone can trigger again.
  let occupiedZone: string | null = null

  function updateTriggers() {
    const { x, z } = character.position
    let inside: (typeof hotspots)[number] | null = null
    for (const h of hotspots) {
      if (Math.hypot(x - h.position.x, z - h.position.z) < h.radius) {
        inside = h
        break
      }
    }
    if (inside && occupiedZone !== inside.id) {
      occupiedZone = inside.id
      callbacks.onZoneChange(inside)
    } else if (!inside && occupiedZone) {
      const prev = hotspots.find((h) => h.id === occupiedZone)
      if (!prev || Math.hypot(x - prev.position.x, z - prev.position.z) > prev.radius * 1.2) {
        occupiedZone = null
        callbacks.onZoneChange(null)
      }
    }

    let nearest: string | null = null
    let nearestD = Infinity
    for (const h of hotspots) {
      const d = Math.hypot(x - h.position.x, z - h.position.z)
      if (d < h.radius * 2.1 && d < nearestD) {
        nearestD = d
        nearest = h.label
      }
    }
    if (nearest !== lastNear) {
      lastNear = nearest
      callbacks.onNearHotspot(nearest)
    }
  }
  let lastNear: string | null = null

  // --- Camera follow with map bounds ------------------------------------------------
  const camFocus = new THREE.Vector3(0, 0, 2)
  const baseOffset = new THREE.Vector3(0, 19, 15.5)
  let zoom = 1
  let cameraSettled = false

  function updateCamera(dt: number) {
    const tx = THREE.MathUtils.clamp(
      character.position.x,
      -WORLD.cameraBoundsX,
      WORLD.cameraBoundsX,
    )
    const tz = THREE.MathUtils.clamp(
      character.position.z,
      -WORLD.cameraBoundsZ,
      WORLD.cameraBoundsZ,
    )
    // Subtle zoom-in while standing in a hotspot to draw focus.
    const inZone = occupiedZone !== null
    const zoomTarget = inZone ? 0.86 : 1
    if (reducedMotion) {
      camFocus.set(tx, 0, tz)
      zoom = zoomTarget
    } else {
      camFocus.x = THREE.MathUtils.damp(camFocus.x, tx, 2.6, dt)
      camFocus.z = THREE.MathUtils.damp(camFocus.z, tz, 2.6, dt)
      zoom = THREE.MathUtils.damp(zoom, zoomTarget, 2, dt)
    }
    cameraSettled =
      Math.abs(camFocus.x - tx) < 0.01 &&
      Math.abs(camFocus.z - tz) < 0.01 &&
      Math.abs(zoom - zoomTarget) < 0.001
    camera.position.set(
      camFocus.x + baseOffset.x * zoom,
      baseOffset.y * zoom,
      camFocus.z + baseOffset.z * zoom,
    )
    camera.lookAt(camFocus.x, 0.8, camFocus.z)
  }

  // --- Day-to-dusk drift ---------------------------------------------------------------
  const sunNoon = new THREE.Color(PALETTE.sun)
  const sunDusk = new THREE.Color(PALETTE.sunDusk)

  function updateDaylight(t: number) {
    if (reducedMotion) return
    const k = (Math.sin(t / 45) + 1) / 2 // very slow, very subtle
    sun.color.copy(sunNoon).lerp(sunDusk, k * 0.45)
    sun.intensity = 1.7 - k * 0.25
    hemi.intensity = 0.9 - k * 0.1
  }

  // --- Main loop ---------------------------------------------------------------------------
  // Frame pacing: rendering is nearly the whole cost, so draw only as often as
  // the scene needs — 60fps while the character or camera moves (also on
  // 120Hz displays), 30fps for the idle ambient motion, and not at all while
  // a modal covers the world.
  const FRAME_ACTIVE = 1 / 60
  const FRAME_IDLE = 1 / 30
  const SHADOW_IDLE = 0.25 // seconds between shadow refreshes when idle
  const clock = new THREE.Clock()
  let rafId = 0
  let sinceFrame = Infinity
  let sinceShadow = Infinity
  let pausedFrameDrawn = false

  function frame() {
    if (disposed) return
    rafId = requestAnimationFrame(frame)
    const delta = clock.getDelta()
    if (paused && pausedFrameDrawn) return
    sinceFrame += delta
    const active = character.moving || !cameraSettled
    // Small slack so 60Hz vsync jitter doesn't skip every other frame.
    if (sinceFrame < (active ? FRAME_ACTIVE : FRAME_IDLE) - 0.002) return
    const dt = Math.min(sinceFrame, 0.05)
    sinceFrame = 0
    const t = clock.elapsedTime

    if (!paused) {
      character.update(t, dt, reducedMotion)
      if (interactive) updateTriggers()
    }
    updateCamera(paused ? 0.0001 : dt)
    world.update(t, dt, reducedMotion)
    fx.update(t, dt, character.position.x, character.position.z, reducedMotion)
    particles.update(t, dt, character.position.x, character.position.z, !paused && character.moving)
    updateDaylight(t)

    sinceShadow += dt
    if (renderer.shadowMap.enabled && (character.moving || sinceShadow >= SHADOW_IDLE)) {
      renderer.shadowMap.needsUpdate = true
      sinceShadow = 0
    }

    if (postfx) postfx.render()
    else renderer.render(scene, camera)
    pausedFrameDrawn = paused
  }

  applyQuality()
  resize()
  frame()

  // --- Public API -----------------------------------------------------------------------------
  return {
    setPaused(p) {
      paused = p
    },
    setInteractive(on) {
      interactive = on
    },
    setLite(l) {
      lite = l
      applyQuality()
    },
    setReducedMotion(r) {
      reducedMotion = r
      particles.setReducedMotion(r)
    },
    setMuted(m) {
      audio.setMuted(m)
    },
    travelTo(hotspotId) {
      if (!interactive) return
      const h = hotspots.find((h) => h.id === hotspotId)
      if (h) character.setTarget(h.position.x, h.position.z)
    },
    playUiSound(kind) {
      audio.ui(kind)
    },
    dispose() {
      disposed = true
      cancelAnimationFrame(rafId)
      window.removeEventListener('resize', resize)
      window.removeEventListener('pointermove', onPointerMove)
      window.removeEventListener('pointerdown', onPointerDown)
      window.removeEventListener('pointerup', onPointerUp)
      audio.dispose()
      postfx?.dispose()
      scene.traverse((o) => {
        if (o instanceof THREE.Mesh || o instanceof THREE.Points || o instanceof THREE.Sprite) {
          o.geometry?.dispose()
          const mats = Array.isArray(o.material) ? o.material : [o.material]
          for (const m of mats) {
            for (const v of Object.values(m)) {
              if (v instanceof THREE.Texture) v.dispose()
            }
            m.dispose()
          }
        }
      })
      renderer.dispose()
    },
  }
}
