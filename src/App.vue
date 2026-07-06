<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import { closeModal, openModal, state } from './state'
import { contentTypes, type ContentType } from './content/schema'
import { hotspots } from './content'
import type { Engine } from './engine/types'
import LoadingScreen from './components/LoadingScreen.vue'
import HintOverlay from './components/HintOverlay.vue'
import SettingsMenu from './components/SettingsMenu.vue'
import JumpMenu from './components/JumpMenu.vue'
import ModalHost from './components/ModalHost.vue'

const canvasRef = ref<HTMLCanvasElement | null>(null)
let engine: Engine | null = null

const gameActive = computed(
  () => state.webgl && !state.classicView && state.engineStatus !== 'unsupported',
)
const showCanvasUi = computed(() => gameActive.value && state.engineStatus === 'ready')

function isContentType(v: string): v is ContentType {
  return (contentTypes as readonly string[]).includes(v)
}

function applyHash() {
  // In classic view the hash anchors scroll to the semantic sections instead.
  if (!gameActive.value) return
  const hash = location.hash.replace('#', '')
  if (isContentType(hash)) {
    state.activeModal = hash
  }
}

async function bootEngine() {
  if (!canvasRef.value || engine || !gameActive.value) return
  state.engineStatus = 'loading'
  try {
    const { createEngine } = await import('./engine')
    engine = createEngine({
      canvas: canvasRef.value,
      hotspots,
      lite: state.liteMode,
      reducedMotion: state.reducedMotion,
      callbacks: {
        onFirstMove() {
          state.hasMoved = true
          state.hintVisible = false
        },
        onEnterHotspot(h) {
          if (!state.activeModal) {
            engine?.playUiSound('open')
            openModal(h.contentType)
          }
        },
        onNearHotspot(label) {
          state.nearHotspotLabel = label
        },
      },
    })
    engine.setMuted(state.muted)
    engine.setPaused(Boolean(state.activeModal))
    state.engineStatus = 'ready'
    if (!state.activeModal) state.hintVisible = true
  } catch (err) {
    console.error('Failed to start 3D engine, falling back to classic view', err)
    state.engineStatus = 'error'
    state.classicView = true
  }
}

function teardownEngine() {
  engine?.dispose()
  engine = null
  state.engineStatus = 'boot'
  state.hintVisible = false
}

function onJump(type: ContentType) {
  const h = hotspots.find((h) => h.contentType === type)
  if (h) engine?.travelTo(h.id)
  engine?.playUiSound('open')
  openModal(type)
}

function onCloseModal() {
  engine?.playUiSound('close')
  closeModal()
}

watch(
  () => state.activeModal,
  (modal) => engine?.setPaused(Boolean(modal)),
)
watch(
  () => state.muted,
  (m) => engine?.setMuted(m),
)
watch(
  () => state.liteMode,
  (l) => engine?.setLite(l),
)
watch(
  () => state.reducedMotion,
  (r) => engine?.setReducedMotion(r),
)
watch(gameActive, (active) => {
  document.documentElement.classList.toggle('game-active', active)
  if (!active) {
    teardownEngine()
  } else {
    // Canvas re-mounts via v-if; boot on next tick + idle.
    requestAnimationFrame(() => scheduleBoot())
  }
})

function scheduleBoot() {
  // Defer the heavy three.js chunk until the browser is idle so the semantic
  // first paint (LCP) is never blocked by the engine download.
  if ('requestIdleCallback' in window) {
    requestIdleCallback(() => bootEngine(), { timeout: 2000 })
  } else {
    setTimeout(() => bootEngine(), 300)
  }
}

function onHashChange() {
  applyHash()
}

onMounted(() => {
  applyHash()
  window.addEventListener('hashchange', onHashChange)

  // Reveal the "Enter the island" affordance inside the classic view (it is
  // meaningless without JS, so it ships hidden).
  const hintEl = document.querySelector<HTMLElement>('[data-needs-js]')
  const enterBtn = document.getElementById('enter-world-btn')
  if (state.webgl && hintEl && enterBtn) {
    hintEl.hidden = false
    enterBtn.addEventListener('click', () => {
      state.classicView = false
    })
  }

  document.documentElement.classList.toggle('game-active', gameActive.value)
  if (gameActive.value) scheduleBoot()
})

onUnmounted(() => {
  window.removeEventListener('hashchange', onHashChange)
  teardownEngine()
})
</script>

<template>
  <div class="shell">
    <template v-if="gameActive">
      <div class="stage" aria-hidden="true">
        <canvas ref="canvasRef" class="stage-canvas"></canvas>
      </div>
      <LoadingScreen v-if="state.engineStatus === 'loading' || state.engineStatus === 'boot'" />
      <HintOverlay v-if="showCanvasUi && state.hintVisible" />
      <p v-if="showCanvasUi && state.nearHotspotLabel && !state.activeModal" class="near-label" aria-hidden="true">
        {{ state.nearHotspotLabel }}
      </p>
      <JumpMenu v-if="showCanvasUi" @jump="onJump" />
    </template>

    <button
      v-if="!gameActive && state.webgl && state.engineStatus !== 'unsupported'"
      class="enter-world-fab"
      type="button"
      @click="state.classicView = false"
    >
      ✦ Enter the island
    </button>

    <SettingsMenu v-if="state.webgl" />
    <ModalHost v-if="state.activeModal" :type="state.activeModal" @close="onCloseModal" />
  </div>
</template>
