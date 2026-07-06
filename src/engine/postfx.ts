import * as THREE from 'three'
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js'
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js'
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js'
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js'
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js'

export interface PostFx {
  render(): void
  setSize(w: number, h: number): void
  dispose(): void
}

/**
 * The miniature-diorama look: a depth-of-field band across the screen —
 * sharp at the focus line, increasingly blurred toward top/bottom edges —
 * plus soft bloom and a warm/cool pastel grade with vignette.
 */
const tiltShiftShader = (horizontal: boolean) => ({
  uniforms: {
    tDiffuse: { value: null as THREE.Texture | null },
    uResolution: { value: new THREE.Vector2(1, 1) },
    uFocus: { value: 0.44 }, // screen-space y of the sharp band (0 bottom, 1 top)
    uBand: { value: 0.25 }, // half-height of the fully sharp region
    uMaxBlur: { value: 6.0 }, // blur radius in pixels at the screen edge
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }`,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform vec2 uResolution;
    uniform float uFocus;
    uniform float uBand;
    uniform float uMaxBlur;
    varying vec2 vUv;
    void main() {
      float dist = abs(vUv.y - uFocus);
      float amount = smoothstep(uBand, uBand + 0.42, dist) * uMaxBlur;
      vec2 dir = ${horizontal ? 'vec2(1.0, 0.0)' : 'vec2(0.0, 1.0)'} / uResolution;
      vec4 sum = vec4(0.0);
      // 9-tap gaussian-ish blur scaled by the tilt-shift amount
      sum += texture2D(tDiffuse, vUv - dir * amount * 4.0) * 0.051;
      sum += texture2D(tDiffuse, vUv - dir * amount * 3.0) * 0.0918;
      sum += texture2D(tDiffuse, vUv - dir * amount * 2.0) * 0.12245;
      sum += texture2D(tDiffuse, vUv - dir * amount * 1.0) * 0.1531;
      sum += texture2D(tDiffuse, vUv) * 0.1633;
      sum += texture2D(tDiffuse, vUv + dir * amount * 1.0) * 0.1531;
      sum += texture2D(tDiffuse, vUv + dir * amount * 2.0) * 0.12245;
      sum += texture2D(tDiffuse, vUv + dir * amount * 3.0) * 0.0918;
      sum += texture2D(tDiffuse, vUv + dir * amount * 4.0) * 0.051;
      gl_FragColor = sum;
    }`,
})

const gradeShader = {
  uniforms: {
    tDiffuse: { value: null as THREE.Texture | null },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }`,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    varying vec2 vUv;
    void main() {
      vec4 tex = texture2D(tDiffuse, vUv);
      vec3 col = tex.rgb;
      // gentle warm highlights / cool shadows (golden-hour grade)
      float luma = dot(col, vec3(0.299, 0.587, 0.114));
      col += (1.0 - luma) * vec3(0.010, 0.004, 0.045); // lift shadows toward lavender
      col += luma * vec3(0.035, 0.016, -0.020);        // warm the highlights
      // slight saturation boost
      col = mix(vec3(luma), col, 1.08);
      // soft vignette
      float v = distance(vUv, vec2(0.5));
      col *= 1.0 - smoothstep(0.45, 0.95, v) * 0.28;
      gl_FragColor = vec4(col, tex.a);
    }`,
}

export function createPostFx(
  renderer: THREE.WebGLRenderer,
  scene: THREE.Scene,
  camera: THREE.Camera,
  width: number,
  height: number,
): PostFx {
  const composer = new EffectComposer(renderer)
  composer.addPass(new RenderPass(scene, camera))

  const bloom = new UnrealBloomPass(new THREE.Vector2(width, height), 0.35, 0.55, 0.82)
  composer.addPass(bloom)

  const tiltH = new ShaderPass(tiltShiftShader(true))
  const tiltV = new ShaderPass(tiltShiftShader(false))
  composer.addPass(tiltH)
  composer.addPass(tiltV)

  const grade = new ShaderPass(gradeShader)
  composer.addPass(grade)
  composer.addPass(new OutputPass())

  const setSize = (w: number, h: number) => {
    composer.setSize(w, h)
    tiltH.uniforms.uResolution.value.set(w, h)
    tiltV.uniforms.uResolution.value.set(w, h)
  }
  setSize(width, height)

  return {
    render: () => composer.render(),
    setSize,
    dispose: () => composer.dispose(),
  }
}
