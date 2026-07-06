<script setup lang="ts">
import { ref } from 'vue'
import { state } from '@/state'
import { usePopMenu } from '@/composables/usePopMenu'

const rootRef = ref<HTMLElement | null>(null)
const toggleRef = ref<HTMLButtonElement | null>(null)
const panelRef = ref<HTMLElement | null>(null)

const { open, setOpen, onMenuKeydown } = usePopMenu({
  hotkey: 's',
  rootRef,
  toggleRef,
  panelRef,
  focusableSelector: 'input',
})
</script>

<template>
  <div ref="rootRef" class="settings" @keydown="onMenuKeydown">
    <button
      ref="toggleRef"
      class="settings-toggle"
      type="button"
      :aria-expanded="open"
      aria-haspopup="true"
      aria-keyshortcuts="s"
      aria-label="Settings (S)"
      title="Settings (S)"
      @click="setOpen(!open, true)"
    >
      <!-- sliders icon -->
      <svg class="ui-icon" viewBox="0 0 24 24" aria-hidden="true">
        <g fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round">
          <path d="M4 7h8.5M19.5 7H20" />
          <path d="M4 12h2.5M13.5 12H20" />
          <path d="M4 17h10.5" />
        </g>
        <g fill="currentColor">
          <circle cx="16" cy="7" r="2.6" />
          <circle cx="10" cy="12" r="2.6" />
          <circle cx="18" cy="17" r="2.6" />
        </g>
      </svg>
    </button>
    <div v-if="open" ref="panelRef" class="settings-panel" role="group" aria-label="Settings">
      <p class="settings-title">Settings <kbd class="kbd-hint">S</kbd></p>
      <label class="settings-row">
        <input v-model="state.muted" type="checkbox" :true-value="false" :false-value="true" />
        <span>Ambient sound</span>
      </label>
      <label class="settings-row">
        <input v-model="state.reducedMotion" type="checkbox" />
        <span>Reduce motion</span>
      </label>
      <label class="settings-row">
        <input v-model="state.liteMode" type="checkbox" />
        <span>Low-power mode</span>
      </label>
      <label class="settings-row">
        <input v-model="state.classicView" type="checkbox" />
        <span>Classic view</span>
      </label>
    </div>
  </div>
</template>
