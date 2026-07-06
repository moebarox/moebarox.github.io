import * as THREE from 'three'

export interface Particles {
  group: THREE.Group
  update(t: number, dt: number, charX: number, charZ: number, charMoving: boolean): void
  spawnDust(x: number, y: number, z: number): void
  setDensity(full: boolean): void
  setReducedMotion(reduced: boolean): void
}

const FIREFLY_COUNT = 90
const FIREFLY_COUNT_LITE = 28

/** Fireflies/light motes (GPU-drifting), footstep dust puffs, character trail. */
export function createParticles(): Particles {
  const group = new THREE.Group()

  // --- Fireflies: all drift math lives in the vertex shader (zero CPU/frame).
  const positions = new Float32Array(FIREFLY_COUNT * 3)
  const seeds = new Float32Array(FIREFLY_COUNT)
  for (let i = 0; i < FIREFLY_COUNT; i++) {
    const a = Math.random() * Math.PI * 2
    const r = 3 + Math.random() * 19
    positions[i * 3] = Math.cos(a) * r
    positions[i * 3 + 1] = 0.6 + Math.random() * 2.4
    positions[i * 3 + 2] = Math.sin(a) * r
    seeds[i] = Math.random() * 100
  }
  const fireflyGeo = new THREE.BufferGeometry()
  fireflyGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3))
  fireflyGeo.setAttribute('aSeed', new THREE.BufferAttribute(seeds, 1))
  const fireflyMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uDrift: { value: 1 },
      uCount: { value: FIREFLY_COUNT },
    },
    vertexShader: /* glsl */ `
      attribute float aSeed;
      uniform float uTime;
      uniform float uDrift;
      uniform float uCount;
      varying float vAlpha;
      void main() {
        vec3 p = position;
        p.x += sin(uTime * 0.35 + aSeed) * 1.4 * uDrift;
        p.z += cos(uTime * 0.28 + aSeed * 1.3) * 1.4 * uDrift;
        p.y += sin(uTime * 0.6 + aSeed * 2.1) * 0.5 * uDrift;
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        float tw = 0.55 + 0.45 * sin(uTime * 2.2 + aSeed * 3.7);
        // uCount lets lite mode fade out part of the buffer (seeds are 0..100)
        float enabled = step(aSeed, uCount + 0.5);
        vAlpha = tw * enabled;
        gl_PointSize = (26.0 / max(1.0, -mv.z)) * (6.0 + 4.0 * tw);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */ `
      varying float vAlpha;
      void main() {
        float d = length(gl_PointCoord - 0.5) * 2.0;
        float a = smoothstep(1.0, 0.0, d);
        a *= a;
        gl_FragColor = vec4(1.0, 0.93, 0.72, a * vAlpha * 0.85);
      }`,
    })
  const fireflies = new THREE.Points(fireflyGeo, fireflyMat)
  group.add(fireflies)

  // --- Sprite pools: dust puffs + trailing light motes.
  const softTex = makeSoftTexture()
  interface PoolSprite {
    sprite: THREE.Sprite
    life: number
    maxLife: number
    rise: number
    grow: number
  }

  function makePool(n: number, color: number, blending: THREE.Blending): PoolSprite[] {
    const pool: PoolSprite[] = []
    for (let i = 0; i < n; i++) {
      const sprite = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: softTex,
          color,
          transparent: true,
          opacity: 0,
          depthWrite: false,
          blending,
        }),
      )
      sprite.visible = false
      group.add(sprite)
      pool.push({ sprite, life: -1, maxLife: 1, rise: 0, grow: 0 })
    }
    return pool
  }

  const dustPool = makePool(12, 0xf5ead6, THREE.NormalBlending)
  const trailPool = makePool(16, 0xffe9b8, THREE.AdditiveBlending)

  function spawn(pool: PoolSprite[], x: number, y: number, z: number, opts: {
    maxLife: number
    scale: number
    rise: number
    grow: number
  }) {
    const p = pool.find((s) => s.life < 0)
    if (!p) return
    p.life = 0
    p.maxLife = opts.maxLife
    p.rise = opts.rise
    p.grow = opts.grow
    p.sprite.position.set(x, y, z)
    p.sprite.scale.setScalar(opts.scale)
    p.sprite.visible = true
  }

  function updatePool(pool: PoolSprite[], dt: number) {
    for (const p of pool) {
      if (p.life < 0) continue
      p.life += dt
      const k = p.life / p.maxLife
      if (k >= 1) {
        p.life = -1
        p.sprite.visible = false
        continue
      }
      p.sprite.material.opacity = (1 - k) * 0.55
      p.sprite.position.y += p.rise * dt
      p.sprite.scale.addScalar(p.grow * dt)
    }
  }

  let trailTimer = 0
  let reduced = false

  return {
    group,
    update(t, dt, charX, charZ, charMoving) {
      fireflyMat.uniforms.uTime.value = t
      fireflyMat.uniforms.uDrift.value = reduced ? 0 : 1
      updatePool(dustPool, dt)
      updatePool(trailPool, dt)
      if (charMoving && !reduced) {
        trailTimer -= dt
        if (trailTimer <= 0) {
          trailTimer = 0.09
          spawn(trailPool, charX + (Math.random() - 0.5) * 0.3, 0.35, charZ + (Math.random() - 0.5) * 0.3, {
            maxLife: 0.9,
            scale: 0.35,
            rise: 0.5,
            grow: 0.15,
          })
        }
      }
    },
    spawnDust(x, y, z) {
      if (reduced) return
      spawn(dustPool, x + (Math.random() - 0.5) * 0.2, y + 0.08, z + (Math.random() - 0.5) * 0.2, {
        maxLife: 0.6,
        scale: 0.22,
        rise: 0.35,
        grow: 0.5,
      })
    },
    setDensity(full) {
      fireflyMat.uniforms.uCount.value = full ? FIREFLY_COUNT : FIREFLY_COUNT_LITE
    },
    setReducedMotion(r) {
      reduced = r
      fireflies.visible = !r
    },
  }
}

function makeSoftTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas')
  c.width = c.height = 64
  const ctx = c.getContext('2d')!
  const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32)
  g.addColorStop(0, 'rgba(255,255,255,1)')
  g.addColorStop(0.5, 'rgba(255,255,255,0.4)')
  g.addColorStop(1, 'rgba(255,255,255,0)')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, 64, 64)
  return new THREE.CanvasTexture(c)
}
