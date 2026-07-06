<script setup lang="ts">
import { onMounted, onUnmounted, ref } from 'vue'
import { state } from '@/state'

const open = ref(false)
const rootRef = ref<HTMLElement | null>(null)

function onDocClick(e: MouseEvent) {
  if (open.value && rootRef.value && !rootRef.value.contains(e.target as Node)) {
    open.value = false
  }
}
function onKeydown(e: KeyboardEvent) {
  if (e.key === 'Escape' && open.value) {
    open.value = false
    e.stopPropagation()
  }
}

onMounted(() => {
  document.addEventListener('click', onDocClick)
  document.addEventListener('keydown', onKeydown)
})
onUnmounted(() => {
  document.removeEventListener('click', onDocClick)
  document.removeEventListener('keydown', onKeydown)
})
</script>

<template>
  <div ref="rootRef" class="settings">
    <button
      class="settings-toggle"
      type="button"
      :aria-expanded="open"
      aria-haspopup="true"
      aria-label="Settings"
      title="Settings"
      @click="open = !open"
    >
      ⚙
    </button>
    <div v-if="open" class="settings-panel" role="group" aria-label="Settings">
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
