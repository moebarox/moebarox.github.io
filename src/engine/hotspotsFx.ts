import * as THREE from 'three'
import type { Hotspot } from '@/content/schema'
import { terrainHeight } from './world'

const HOTSPOT_COLORS: Record<Hotspot['contentType'], number> = {
  about: 0xf2a5a5,
  resume: 0xf0c987,
  projects: 0xa5c8f2,
  skills: 0xc3aaf0,
  contact: 0xf2b8d8,
}

export interface HotspotsFx {
  group: THREE.Group
  update(t: number, dt: number, charX: number, charZ: number, reducedMotion: boolean): void
}

/**
 * Visual language for interactive areas: animated dashed ring decal on the
 * ground + breathing glow + floating content-type icon + proximity label.
 */
export function createHotspotsFx(hotspots: Hotspot[]): HotspotsFx {
  const group = new THREE.Group()
  const entries: {
    ring: THREE.Mesh
    ringMat: THREE.ShaderMaterial
    icon: THREE.Sprite
    label: THREE.Sprite
    baseIconY: number
    phase: number
    h: Hotspot
  }[] = []

  hotspots.forEach((h, i) => {
    const color = new THREE.Color(HOTSPOT_COLORS[h.contentType])
    const ringMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: {
        uTime: { value: 0 },
        uColor: { value: color },
      },
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        void main() {
          vUv = uv * 2.0 - 1.0;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }`,
      fragmentShader: /* glsl */ `
        uniform float uTime;
        uniform vec3 uColor;
        varying vec2 vUv;
        #define TAU 6.28318530718
        void main() {
          float d = length(vUv);
          float angle = atan(vUv.y, vUv.x);
          // rotating dashed border
          float dash = step(0.35, fract(angle / TAU * 18.0 - uTime * 0.35));
          float ring = smoothstep(0.86, 0.9, d) * (1.0 - smoothstep(0.95, 1.0, d)) * dash;
          // breathing inner glow
          float pulse = 0.5 + 0.5 * sin(uTime * 2.0);
          float glow = (1.0 - smoothstep(0.0, 0.9, d)) * (0.10 + 0.08 * pulse);
          float a = ring * 0.9 + glow;
          if (a < 0.01) discard;
          gl_FragColor = vec4(uColor + vec3(0.15), a);
        }`,
    })
    const ring = new THREE.Mesh(new THREE.PlaneGeometry(h.radius * 2, h.radius * 2), ringMat)
    ring.rotation.x = -Math.PI / 2
    const y = terrainHeight(h.position.x, h.position.z)
    ring.position.set(h.position.x, y + 0.06, h.position.z)

    const icon = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: makeIconTexture(h.icon, HOTSPOT_COLORS[h.contentType]),
        transparent: true,
        depthWrite: false,
      }),
    )
    const baseIconY = y + 2.6
    icon.position.set(h.position.x, baseIconY, h.position.z)
    icon.scale.setScalar(0.85)

    const label = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: makeLabelTexture(h.label),
        transparent: true,
        depthWrite: false,
        opacity: 0,
      }),
    )
    label.position.set(h.position.x, baseIconY + 0.85, h.position.z)
    label.scale.set(2.6, 0.72, 1)

    group.add(ring, icon, label)
    entries.push({ ring, ringMat, icon, label, baseIconY, phase: i * 1.7, h })
  })

  return {
    group,
    update(t, dt, charX, charZ, reducedMotion) {
      for (const e of entries) {
        if (!reducedMotion) {
          e.ringMat.uniforms.uTime.value = t
          e.icon.position.y = e.baseIconY + Math.sin(t * 1.6 + e.phase) * 0.14
        }
        const dist = Math.hypot(charX - e.h.position.x, charZ - e.h.position.z)
        const want = dist < e.h.radius * 2.0 ? 1 : 0
        const mat = e.label.material
        mat.opacity = THREE.MathUtils.damp(mat.opacity, want, 6, dt)
      }
    },
  }
}

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  ctx.beginPath()
  ctx.moveTo(x + r, y)
  ctx.arcTo(x + w, y, x + w, y + h, r)
  ctx.arcTo(x + w, y + h, x, y + h, r)
  ctx.arcTo(x, y + h, x, y, r)
  ctx.arcTo(x, y, x + w, y, r)
  ctx.closePath()
}

/** Hand-drawn vector glyphs (no font/emoji dependency). */
function makeIconTexture(icon: Hotspot['icon'], accent: number): THREE.CanvasTexture {
  const c = document.createElement('canvas')
  c.width = c.height = 128
  const ctx = c.getContext('2d')!
  // soft round badge
  ctx.fillStyle = 'rgba(255, 250, 243, 0.95)'
  ctx.beginPath()
  ctx.arc(64, 64, 54, 0, Math.PI * 2)
  ctx.fill()
  ctx.strokeStyle = `#${accent.toString(16).padStart(6, '0')}`
  ctx.lineWidth = 6
  ctx.stroke()

  ctx.strokeStyle = '#3b3554'
  ctx.fillStyle = '#3b3554'
  ctx.lineWidth = 7
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'

  switch (icon) {
    case 'person': {
      ctx.beginPath()
      ctx.arc(64, 50, 15, 0, Math.PI * 2)
      ctx.fill()
      ctx.beginPath()
      ctx.arc(64, 98, 26, Math.PI, 0)
      ctx.fill()
      break
    }
    case 'document': {
      roundRect(ctx, 42, 34, 44, 60, 6)
      ctx.stroke()
      for (const y of [50, 64, 78]) {
        ctx.beginPath()
        ctx.moveTo(52, y)
        ctx.lineTo(76, y)
        ctx.stroke()
      }
      break
    }
    case 'briefcase': {
      roundRect(ctx, 36, 50, 56, 40, 8)
      ctx.stroke()
      ctx.beginPath()
      ctx.moveTo(52, 50)
      ctx.lineTo(52, 42)
      ctx.lineTo(76, 42)
      ctx.lineTo(76, 50)
      ctx.stroke()
      ctx.beginPath()
      ctx.moveTo(36, 68)
      ctx.lineTo(92, 68)
      ctx.stroke()
      break
    }
    case 'sparkles': {
      const star = (cx: number, cy: number, s: number) => {
        ctx.beginPath()
        ctx.moveTo(cx, cy - s)
        ctx.quadraticCurveTo(cx, cy, cx + s, cy)
        ctx.quadraticCurveTo(cx, cy, cx, cy + s)
        ctx.quadraticCurveTo(cx, cy, cx - s, cy)
        ctx.quadraticCurveTo(cx, cy, cx, cy - s)
        ctx.fill()
      }
      star(60, 58, 26)
      star(88, 84, 12)
      break
    }
    case 'mail': {
      roundRect(ctx, 34, 44, 60, 42, 6)
      ctx.stroke()
      ctx.beginPath()
      ctx.moveTo(36, 48)
      ctx.lineTo(64, 70)
      ctx.lineTo(92, 48)
      ctx.stroke()
      break
    }
  }
  return new THREE.CanvasTexture(c)
}

function makeLabelTexture(text: string): THREE.CanvasTexture {
  const c = document.createElement('canvas')
  c.width = 512
  c.height = 144
  const ctx = c.getContext('2d')!
  ctx.font = '600 64px "Avenir Next", "Segoe UI", system-ui, sans-serif'
  const w = Math.min(480, ctx.measureText(text).width + 72)
  roundRect(ctx, (512 - w) / 2, 24, w, 96, 48)
  ctx.fillStyle = 'rgba(59, 53, 84, 0.82)'
  ctx.fill()
  ctx.fillStyle = '#fffaf3'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText(text, 256, 76)
  return new THREE.CanvasTexture(c)
}
