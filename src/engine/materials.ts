import * as THREE from 'three'

let gradientMap: THREE.DataTexture | null = null

/** Shared 3-step gradient for toon shading — soft, no harsh terminator. */
function getGradientMap(): THREE.DataTexture {
  if (!gradientMap) {
    const data = new Uint8Array([120, 120, 120, 255, 200, 200, 200, 255, 255, 255, 255, 255])
    gradientMap = new THREE.DataTexture(data, 3, 1, THREE.RGBAFormat)
    gradientMap.needsUpdate = true
  }
  return gradientMap
}

export function toon(color: number, opts: { emissive?: number; emissiveIntensity?: number } = {}) {
  return new THREE.MeshToonMaterial({
    color,
    gradientMap: getGradientMap(),
    emissive: opts.emissive ?? 0x000000,
    emissiveIntensity: opts.emissiveIntensity ?? 1,
  })
}

export interface WindUniform {
  value: number
}

/**
 * Adds a gentle wind sway to an (instanced) toon material — vertices bend by
 * height, phased per instance so a forest doesn't move in lockstep.
 */
export function addWind(material: THREE.Material, wind: { time: WindUniform }) {
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uWindTime = wind.time
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float uWindTime;')
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        #ifdef USE_INSTANCING
          float windPhase = instanceMatrix[3][0] * 1.7 + instanceMatrix[3][2] * 2.3;
          float windAmt = max(transformed.y + 0.6, 0.0);
          transformed.x += sin(uWindTime * 1.3 + windPhase) * windAmt * 0.05;
          transformed.z += cos(uWindTime * 1.1 + windPhase) * windAmt * 0.04;
        #endif`,
      )
  }
  material.customProgramCacheKey = () => 'toon-wind'
}
