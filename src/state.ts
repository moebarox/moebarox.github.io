import { reactive } from 'vue'
import type { ContentType, Hotspot } from './content/schema'

export type EngineStatus = 'boot' | 'loading' | 'ready' | 'unsupported' | 'error'

function webglSupported(): boolean {
  try {
    const canvas = document.createElement('canvas')
    return Boolean(canvas.getContext('webgl2') || canvas.getContext('webgl'))
  } catch {
    return false
  }
}

const prefersReducedMotion =
  typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches

// Default to lite mode on coarse-pointer (mobile/tablet) or low-core devices;
// users can opt into full effects from the settings menu.
const likelyLowEnd =
  typeof matchMedia !== 'undefined' &&
  (matchMedia('(pointer: coarse)').matches || (navigator.hardwareConcurrency ?? 8) <= 4)

export const state = reactive({
  engineStatus: 'boot' as EngineStatus,
  webgl: webglSupported(),
  activeModal: null as ContentType | null,
  hintVisible: false,
  hasMoved: false,
  // Sound is on by default; the browser's autoplay policy means it actually
  // starts on the first click/keypress (handled inside the audio system).
  muted: false,
  reducedMotion: prefersReducedMotion,
  liteMode: likelyLowEnd,
  classicView: false,
  /** World interaction unlocks once the hint's Start button is pressed. */
  started: false,
  nearHotspotLabel: null as string | null,
  /** Hotspot the character is currently standing in (content opens on demand). */
  currentZone: null as Hotspot | null,
})

export function openModal(type: ContentType) {
  state.activeModal = type
  history.replaceState(null, '', `#${type}`)
}

export function closeModal() {
  state.activeModal = null
  history.replaceState(null, '', location.pathname + location.search)
}
