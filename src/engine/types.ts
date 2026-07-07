import type { Hotspot } from '@/content/schema'

/**
 * The contract between the Vue app shell and the 3D engine. The engine module
 * is dynamically imported after first paint, so the shell only ever imports
 * types from here.
 */

export interface EngineCallbacks {
  /** Fired once, the first time the character starts moving. */
  onFirstMove(): void
  /**
   * Fired when the character enters a hotspot's trigger area (with the
   * hotspot) and when it leaves it (with null). Opening the content is the
   * shell's decision — e.g. on a key press — not automatic.
   */
  onZoneChange(hotspot: Hotspot | null): void
  /** Fired with the nearest hotspot label when within approach range, else null. */
  onNearHotspot(label: string | null): void
}

export interface EngineOptions {
  canvas: HTMLCanvasElement
  hotspots: Hotspot[]
  lite: boolean
  reducedMotion: boolean
  /** Whether world input starts enabled (false until the hint's Start button). */
  interactive: boolean
  callbacks: EngineCallbacks
}

export interface Engine {
  /** Pause simulation + input (modal open). Rendering keeps the last frame. */
  setPaused(paused: boolean): void
  /** Enable/disable world input (steering, triggers, fast travel). */
  setInteractive(on: boolean): void
  setLite(lite: boolean): void
  setReducedMotion(reduced: boolean): void
  setMuted(muted: boolean): void
  /** Walk the character to a hotspot (keyboard "jump to section" fast travel). */
  travelTo(hotspotId: string): void
  playUiSound(kind: 'open' | 'close'): void
  dispose(): void
}
