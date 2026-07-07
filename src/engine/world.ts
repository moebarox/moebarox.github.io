import * as THREE from 'three'
import type { Hotspot } from '@/content/schema'
import { PALETTE, WORLD } from './palette'
import { addWind, toon, type WindUniform } from './materials'

export interface World {
  group: THREE.Group
  wind: { time: WindUniform }
  update(t: number, dt: number, reducedMotion: boolean): void
  setLite(lite: boolean): void
}

/** Deterministic PRNG so the island layout is identical every visit. */
function mulberry32(seed: number) {
  let a = seed
  return () => {
    a |= 0
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function terrainHeight(x: number, z: number): number {
  const r = Math.hypot(x, z)
  const dome = Math.max(0, 1 - (r / WORLD.islandRadius) ** 2) * 0.9
  const ripple = Math.sin(x * 0.35) * Math.cos(z * 0.3) * 0.18
  return dome + ripple * Math.max(0, 1 - r / WORLD.islandRadius)
}

function buildTerrain(): THREE.Mesh {
  // A subdivided plane (CircleGeometry has no radial segments, so per-vertex
  // height/color would interpolate straight from center to rim). Vertices
  // beyond the island radius sink below the water plane.
  const size = (WORLD.islandRadius + 8) * 2
  const geo = new THREE.PlaneGeometry(size, size, 90, 90)
  geo.rotateX(-Math.PI / 2)
  const pos = geo.attributes.position
  const colors = new Float32Array(pos.count * 3)
  const grass = new THREE.Color(PALETTE.grass)
  const grassDark = new THREE.Color(PALETTE.grassDark)
  const sand = new THREE.Color(PALETTE.sand)
  const c = new THREE.Color()
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i)
    const z = pos.getZ(i)
    const r = Math.hypot(x, z)
    let y = terrainHeight(x, z)
    if (r > WORLD.islandRadius) y -= (r - WORLD.islandRadius) * 0.8
    pos.setY(i, y)
    const patch = (Math.sin(x * 0.8 + 3) * Math.cos(z * 0.7) + 1) / 2
    c.copy(grass).lerp(grassDark, patch * 0.6)
    const sandBlend = THREE.MathUtils.smoothstep(r, WORLD.walkRadius - 1.5, WORLD.walkRadius + 2)
    c.lerp(sand, sandBlend)
    colors[i * 3] = c.r
    colors[i * 3 + 1] = c.g
    colors[i * 3 + 2] = c.b
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3))
  geo.computeVertexNormals()
  const mat = toon(0xffffff)
  mat.vertexColors = true
  const mesh = new THREE.Mesh(geo, mat)
  mesh.receiveShadow = true
  return mesh
}

function buildWater(): { mesh: THREE.Mesh; uniforms: { uTime: WindUniform } } {
  const uniforms = { uTime: { value: 0 } }
  const mat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: uniforms.uTime,
      uDeep: { value: new THREE.Color(PALETTE.water) },
      uLight: { value: new THREE.Color(PALETTE.waterLight) },
    },
    vertexShader: /* glsl */ `
      varying vec2 vXZ;
      void main() {
        vXZ = position.xy;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uDeep;
      uniform vec3 uLight;
      varying vec2 vXZ;
      void main() {
        float d = length(vXZ);
        float shore = smoothstep(34.0, 24.5, d);
        float wave = sin(vXZ.x * 1.3 + uTime * 0.9) + sin(vXZ.y * 1.1 - uTime * 0.7)
                   + sin((vXZ.x - vXZ.y) * 0.9 + uTime * 0.5);
        float shimmer = smoothstep(2.45, 2.95, wave) * 0.18;
        vec3 col = mix(uDeep, uLight, shore * 0.6 + wave * 0.015);
        col += shimmer;
        // soft foam ring at the shoreline
        float foam = smoothstep(26.5, 25.7, d) * (0.35 + 0.15 * sin(uTime * 1.4 + d * 3.0));
        col = mix(col, vec3(1.0), clamp(foam, 0.0, 0.6));
        gl_FragColor = vec4(col, 1.0);
      }`,
  })
  const geo = new THREE.CircleGeometry(110, 64)
  geo.rotateX(-Math.PI / 2)
  const mesh = new THREE.Mesh(geo, mat)
  mesh.position.y = -0.3
  return { mesh, uniforms }
}

function buildSky(): THREE.Mesh {
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: {
      uTop: { value: new THREE.Color(PALETTE.skyTop) },
      uMid: { value: new THREE.Color(PALETTE.skyMid) },
      uHorizon: { value: new THREE.Color(PALETTE.skyHorizon) },
    },
    vertexShader: /* glsl */ `
      varying vec3 vPos;
      void main() {
        vPos = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uTop; uniform vec3 uMid; uniform vec3 uHorizon;
      varying vec3 vPos;
      void main() {
        float h = clamp(normalize(vPos).y, 0.0, 1.0);
        vec3 col = mix(uHorizon, uMid, smoothstep(0.0, 0.25, h));
        col = mix(col, uTop, smoothstep(0.25, 0.7, h));
        gl_FragColor = vec4(col, 1.0);
      }`,
  })
  return new THREE.Mesh(new THREE.SphereGeometry(130, 32, 16), mat)
}

interface Scatter {
  trees: THREE.Group
  update(t: number): void
}

function scatterVegetation(
  rand: () => number,
  hotspots: Hotspot[],
  wind: { time: WindUniform },
): Scatter {
  const group = new THREE.Group()

  const clearOfHotspots = (x: number, z: number, margin: number) =>
    hotspots.every((h) => Math.hypot(x - h.position.x, z - h.position.z) > h.radius + margin)

  // Trees — instanced trunk + two foliage cones with wind sway.
  const treeSpots: { x: number; z: number; s: number; rot: number }[] = []
  let guard = 0
  while (treeSpots.length < 26 && guard++ < 400) {
    const a = rand() * Math.PI * 2
    const r = 13 + rand() * 8
    const x = Math.cos(a) * r
    const z = Math.sin(a) * r
    if (!clearOfHotspots(x, z, 2.2)) continue
    if (Math.hypot(x, z) < 4) continue
    if (treeSpots.some((t) => Math.hypot(t.x - x, t.z - z) < 2.4)) continue
    treeSpots.push({ x, z, s: 0.8 + rand() * 0.55, rot: rand() * Math.PI * 2 })
  }

  const trunkGeo = new THREE.CylinderGeometry(0.12, 0.2, 1.0, 6)
  trunkGeo.translate(0, 0.5, 0)
  const trunkMat = toon(PALETTE.trunk)
  const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, treeSpots.length)

  const leafGeo = new THREE.ConeGeometry(0.95, 1.9, 7)
  leafGeo.translate(0, 1.7, 0)
  const leafTopGeo = new THREE.ConeGeometry(0.6, 1.2, 7)
  leafTopGeo.translate(0, 2.7, 0)
  const leafMat = toon(0xffffff)
  addWind(leafMat, wind)
  const leaves = new THREE.InstancedMesh(leafGeo, leafMat, treeSpots.length)
  const leavesTop = new THREE.InstancedMesh(leafTopGeo, leafMat, treeSpots.length)

  const m = new THREE.Matrix4()
  const q = new THREE.Quaternion()
  const up = new THREE.Vector3(0, 1, 0)
  const col = new THREE.Color()
  treeSpots.forEach((t, i) => {
    const y = terrainHeight(t.x, t.z) - 0.05
    q.setFromAxisAngle(up, t.rot)
    m.compose(new THREE.Vector3(t.x, y, t.z), q, new THREE.Vector3(t.s, t.s, t.s))
    trunks.setMatrixAt(i, m)
    leaves.setMatrixAt(i, m)
    leavesTop.setMatrixAt(i, m)
    col.set(PALETTE.leaves[i % PALETTE.leaves.length])
    leaves.setColorAt(i, col)
    leavesTop.setColorAt(i, col.clone().offsetHSL(0, 0, 0.05))
  })
  for (const mesh of [trunks, leaves, leavesTop]) {
    mesh.castShadow = true
    group.add(mesh)
  }

  // Rocks
  const rockGeo = new THREE.DodecahedronGeometry(0.5)
  const rockMat = toon(PALETTE.rock)
  const rockCount = 12
  const rocks = new THREE.InstancedMesh(rockGeo, rockMat, rockCount)
  for (let i = 0; i < rockCount; i++) {
    let x = 0
    let z = 0
    let ok = false
    for (let tries = 0; tries < 40 && !ok; tries++) {
      const a = rand() * Math.PI * 2
      const r = 6 + rand() * 14
      x = Math.cos(a) * r
      z = Math.sin(a) * r
      ok = clearOfHotspots(x, z, 1.2) && !treeSpots.some((t) => Math.hypot(t.x - x, t.z - z) < 1.6)
    }
    const s = 0.5 + rand() * 0.8
    q.setFromAxisAngle(up, rand() * Math.PI * 2)
    m.compose(
      new THREE.Vector3(x, terrainHeight(x, z) - 0.1, z),
      q,
      new THREE.Vector3(s, s * (0.5 + rand() * 0.4), s),
    )
    rocks.setMatrixAt(i, m)
    rocks.setColorAt(i, col.set(PALETTE.rock).offsetHSL(0, 0, (rand() - 0.5) * 0.12))
  }
  rocks.castShadow = true
  group.add(rocks)

  // Flowers + grass tufts (decorative)
  const flowerGeo = new THREE.SphereGeometry(0.09, 6, 5)
  flowerGeo.translate(0, 0.12, 0)
  const flowerMat = toon(0xffffff)
  const flowerColors = [0xf8c8d4, 0xfce6b8, 0xffffff, 0xd6c6f2, 0xbfe3f2]
  const flowers = new THREE.InstancedMesh(flowerGeo, flowerMat, 70)
  for (let i = 0; i < 70; i++) {
    const a = rand() * Math.PI * 2
    const r = 2 + rand() * 18
    const x = Math.cos(a) * r
    const z = Math.sin(a) * r
    m.compose(
      new THREE.Vector3(x, terrainHeight(x, z), z),
      q.setFromAxisAngle(up, 0),
      new THREE.Vector3(1, 1, 1),
    )
    flowers.setMatrixAt(i, m)
    flowers.setColorAt(i, col.set(flowerColors[Math.floor(rand() * flowerColors.length)]))
  }
  group.add(flowers)

  const tuftGeo = new THREE.ConeGeometry(0.07, 0.35, 4)
  tuftGeo.translate(0, 0.17, 0)
  const tuftMat = toon(PALETTE.grassDark)
  addWind(tuftMat, wind)
  const tufts = new THREE.InstancedMesh(tuftGeo, tuftMat, 90)
  for (let i = 0; i < 90; i++) {
    const a = rand() * Math.PI * 2
    const r = 2 + rand() * 19
    const x = Math.cos(a) * r
    const z = Math.sin(a) * r
    m.compose(
      new THREE.Vector3(x, terrainHeight(x, z), z),
      q.setFromAxisAngle(up, rand() * Math.PI),
      new THREE.Vector3(1, 0.8 + rand() * 0.8, 1),
    )
    tufts.setMatrixAt(i, m)
  }
  group.add(tufts)

  return {
    trees: group,
    update() {
      /* wind time is shared via uniform; nothing per-frame here */
    },
  }
}

/** One landmark structure per hotspot, keyed by contentType. */
function buildLandmarks(hotspots: Hotspot[]): THREE.Group {
  const group = new THREE.Group()

  const place = (obj: THREE.Object3D, x: number, z: number) => {
    obj.position.set(x, terrainHeight(x, z), z)
    obj.traverse((o) => {
      if (o instanceof THREE.Mesh) o.castShadow = true
    })
    group.add(obj)
  }

  for (const h of hotspots) {
    const { x, z } = h.position
    const toward = Math.atan2(-x, -z) // face island center

    if (h.contentType === 'resume') {
      // An enchanted tome on a stone lectern — pages aglow with a painted
      // rune, ringed by a slowly spinning magic circle and orbiting motes.
      const tome = new THREE.Group()
      const plinth = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.52, 0.14, 7), toon(PALETTE.stone))
      plinth.position.y = 0.07
      const pedestal = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.44, 0.5, 7), toon(PALETTE.stone))
      pedestal.position.y = 0.39

      const pageGeo = new THREE.BoxGeometry(0.6, 0.05, 0.46)
      pageGeo.translate(0.3, 0, 0)
      const pageMat = toon(PALETTE.cream)
      const pageL = new THREE.Mesh(pageGeo, pageMat)
      pageL.rotation.set(0, Math.PI, 0.3)
      pageL.position.y = 0.66
      const pageR = new THREE.Mesh(pageGeo, pageMat)
      pageR.rotation.z = -0.3
      pageR.position.y = 0.66

      const runeGlow = new THREE.Mesh(
        new THREE.PlaneGeometry(0.82, 0.46),
        new THREE.MeshBasicMaterial({ map: makeRuneTexture(), transparent: true }),
      )
      runeGlow.rotation.x = -Math.PI / 2
      runeGlow.position.y = 0.7

      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(0.46, 0.025, 6, 24),
        toon(PALETTE.gold, { emissive: 0xffd27a, emissiveIntensity: 1.6 }),
      )
      ring.rotation.x = -Math.PI / 2
      ring.position.y = 1.15
      ring.userData.float = { base: 1.15, phase: 0.6 }
      ring.userData.spin = 0.5

      const moteMat = toon(0xffffff, { emissive: 0xcab8ff, emissiveIntensity: 2.6 })
      const motes: THREE.Mesh[] = []
      for (let i = 0; i < 3; i++) {
        const mote = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 6), moteMat)
        const phase = (i / 3) * Math.PI * 2
        mote.userData.orbit = { radius: 0.5, speed: 0.55, phase, z: 0 }
        mote.userData.float = { base: 1.15 + Math.sin(phase) * 0.18, phase: phase * 1.7 }
        motes.push(mote)
      }

      tome.add(plinth, pedestal, pageL, pageR, runeGlow, ring, ...motes)
      tome.rotation.y = toward
      place(tome, x, z - 0.6)
    } else if (h.contentType === 'projects') {
      // Gallery — standing arches with floating pastel "paintings"
      const gallery = new THREE.Group()
      const paintingColors: [number, number][] = [
        [0xf4b8c1, 0xc9c3ee],
        [0xbfe3f2, 0xc5e8cd],
        [0xffd9b3, 0xf4b8c1],
      ]
      for (let i = 0; i < 3; i++) {
        const a = (i - 1) * 0.85
        const px = Math.sin(a) * 2.2
        const pz = -Math.cos(a) * 1.4 - 0.8
        const arch = new THREE.Mesh(new THREE.TorusGeometry(1.0, 0.09, 8, 28), toon(0xe6cf9a))
        arch.position.set(px, 1.1, pz)
        arch.rotation.y = -a
        const canvasTex = makeGradientTexture(paintingColors[i][0], paintingColors[i][1])
        const painting = new THREE.Mesh(
          new THREE.PlaneGeometry(1.05, 0.8),
          new THREE.MeshBasicMaterial({ map: canvasTex, side: THREE.DoubleSide }),
        )
        painting.position.set(px, 1.15, pz)
        painting.rotation.y = -a
        painting.userData.float = { base: 1.15, phase: i * 2.1 }
        gallery.add(arch, painting)
      }
      gallery.rotation.y = toward
      place(gallery, x, z)
    } else if (h.contentType === 'about') {
      // Shrine — torii gate + floating orb
      const shrine = new THREE.Group()
      const mat = toon(PALETTE.toriRed)
      const p1 = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.17, 2.4, 8), mat)
      p1.position.set(-1.1, 1.2, 0)
      const p2 = p1.clone()
      p2.position.x = 1.1
      const lintel = new THREE.Mesh(new THREE.BoxGeometry(3.1, 0.22, 0.34), mat)
      lintel.position.y = 2.4
      const lintel2 = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.16, 0.26), mat)
      lintel2.position.y = 2.0
      const orb = new THREE.Mesh(
        new THREE.SphereGeometry(0.26, 16, 12),
        toon(PALETTE.glow, { emissive: 0xffe2a0, emissiveIntensity: 2.2 }),
      )
      orb.position.y = 1.5
      orb.userData.float = { base: 1.5, phase: 0 }
      shrine.add(p1, p2, lintel, lintel2, orb)
      shrine.rotation.y = toward
      place(shrine, x, z - 0.8)
    } else if (h.contentType === 'skills') {
      // Circle of rune stones
      const stones = new THREE.Group()
      const n = 5
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2
        const sx = Math.cos(a) * 1.7
        const sz = Math.sin(a) * 1.7
        const stone = new THREE.Mesh(
          new THREE.CylinderGeometry(0.2, 0.3, 1.1 + (i % 2) * 0.35, 5),
          toon(PALETTE.stone),
        )
        stone.position.set(sx, 0.55, sz)
        stone.rotation.y = a
        const rune = new THREE.Mesh(
          new THREE.SphereGeometry(0.07, 8, 6),
          toon(0xffffff, { emissive: 0xb8a8ff, emissiveIntensity: 2.5 }),
        )
        rune.position.set(sx, 1.2 + (i % 2) * 0.3, sz)
        rune.userData.float = { base: 1.2 + (i % 2) * 0.3, phase: i * 1.3 }
        stones.add(stone, rune)
      }
      place(stones, x, z)
    } else if (h.contentType === 'contact') {
      // Mailbox + signpost
      const post = new THREE.Group()
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.09, 1.1, 8), toon(0x8a6a52))
      pole.position.y = 0.55
      const box = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.5, 0.46), toon(PALETTE.rose))
      box.position.y = 1.25
      const flag = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.3, 0.12), toon(0xf05a5a))
      flag.position.set(0.39, 1.45, 0)
      const sign = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.34, 0.06), toon(PALETTE.cream))
      sign.position.set(-0.9, 1.0, 0.2)
      sign.rotation.y = 0.3
      const signPole = new THREE.Mesh(
        new THREE.CylinderGeometry(0.05, 0.06, 1.0, 6),
        toon(0x8a6a52),
      )
      signPole.position.set(-0.9, 0.5, 0.2)
      post.add(pole, box, flag, sign, signPole)
      post.rotation.y = toward
      place(post, x, z - 0.6)
    }
  }
  return group
}

function makeGradientTexture(c1: number, c2: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 64
  const ctx = canvas.getContext('2d')!
  const g = ctx.createLinearGradient(0, 0, 64, 64)
  g.addColorStop(0, `#${c1.toString(16).padStart(6, '0')}`)
  g.addColorStop(1, `#${c2.toString(16).padStart(6, '0')}`)
  ctx.fillStyle = g
  ctx.fillRect(0, 0, 64, 64)
  // a tiny "hill + sun" so the paintings read as art, not swatches
  ctx.fillStyle = 'rgba(255,255,255,0.65)'
  ctx.beginPath()
  ctx.arc(46, 18, 7, 0, Math.PI * 2)
  ctx.fill()
  ctx.fillStyle = 'rgba(60,50,90,0.35)'
  ctx.beginPath()
  ctx.ellipse(28, 62, 30, 14, 0, Math.PI, 0)
  ctx.fill()
  return new THREE.CanvasTexture(canvas)
}

/** A glowing arcane sigil painted on canvas, for the resume tome's open page. */
function makeRuneTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas')
  canvas.width = 96
  canvas.height = 56
  const ctx = canvas.getContext('2d')!
  ctx.strokeStyle = 'rgba(255,214,140,0.9)'
  ctx.fillStyle = 'rgba(255,214,140,0.9)'
  ctx.lineWidth = 2
  ctx.beginPath()
  ctx.arc(48, 28, 16, 0, Math.PI * 2)
  ctx.stroke()
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2
    ctx.beginPath()
    ctx.moveTo(48 + Math.cos(a) * 16, 28 + Math.sin(a) * 16)
    ctx.lineTo(48 + Math.cos(a) * 24, 28 + Math.sin(a) * 24)
    ctx.stroke()
  }
  ctx.beginPath()
  ctx.arc(48, 28, 4, 0, Math.PI * 2)
  ctx.fill()
  return new THREE.CanvasTexture(canvas)
}

export function createWorld(hotspots: Hotspot[]): World {
  const group = new THREE.Group()
  const wind = { time: { value: 0 } }
  const rand = mulberry32(20260706)

  group.add(buildTerrain())
  const water = buildWater()
  group.add(water.mesh)
  group.add(buildSky())
  const veg = scatterVegetation(rand, hotspots, wind)
  group.add(veg.trees)
  const landmarks = buildLandmarks(hotspots)
  group.add(landmarks)

  // Cloud shadows — a huge, slowly drifting alpha-blob plane.
  const cloudCanvas = document.createElement('canvas')
  cloudCanvas.width = cloudCanvas.height = 256
  const cctx = cloudCanvas.getContext('2d')!
  for (let i = 0; i < 14; i++) {
    const cx = rand() * 256
    const cy = rand() * 256
    const cr = 24 + rand() * 42
    const grad = cctx.createRadialGradient(cx, cy, 0, cx, cy, cr)
    grad.addColorStop(0, 'rgba(255,255,255,0.5)')
    grad.addColorStop(1, 'rgba(255,255,255,0)')
    cctx.fillStyle = grad
    cctx.fillRect(0, 0, 256, 256)
  }
  const cloudTex = new THREE.CanvasTexture(cloudCanvas)
  cloudTex.wrapS = cloudTex.wrapT = THREE.RepeatWrapping
  cloudTex.repeat.set(2, 2)
  const cloudShadows = new THREE.Mesh(
    new THREE.PlaneGeometry(90, 90),
    new THREE.MeshBasicMaterial({
      color: 0x3b3554,
      alphaMap: cloudTex,
      transparent: true,
      opacity: 0.07,
      depthWrite: false,
    }),
  )
  cloudShadows.rotation.x = -Math.PI / 2
  cloudShadows.position.y = 1.6
  group.add(cloudShadows)

  const floaters: THREE.Object3D[] = []
  group.traverse((o) => {
    if (o.userData.float || o.userData.orbit || o.userData.spin) floaters.push(o)
  })

  return {
    group,
    wind,
    update(t, dt, reducedMotion) {
      water.uniforms.uTime.value = t
      if (!reducedMotion) {
        wind.time.value = t
        cloudTex.offset.x += dt * 0.006
        cloudTex.offset.y += dt * 0.0035
        for (const f of floaters) {
          if (f.userData.float) {
            f.position.y = f.userData.float.base + Math.sin(t * 1.2 + f.userData.float.phase) * 0.09
          }
          if (f.userData.orbit) {
            const o = f.userData.orbit
            f.position.x = Math.cos(t * o.speed + o.phase) * o.radius
            f.position.z = o.z + Math.sin(t * o.speed + o.phase) * o.radius
          }
          if (f.userData.spin) {
            f.rotation.y = t * f.userData.spin
          }
        }
      }
    },
    setLite(lite) {
      cloudShadows.visible = !lite
    },
  }
}

export { terrainHeight }
