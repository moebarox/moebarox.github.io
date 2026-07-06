<script setup lang="ts">
import { onMounted, onUnmounted, ref } from 'vue'
import { hotspots, sectionTitles } from '@/content'
import type { ContentType } from '@/content/schema'

const emit = defineEmits<{ jump: [type: ContentType] }>()
const open = ref(false)
const rootRef = ref<HTMLElement | null>(null)

function pick(type: ContentType) {
  open.value = false
  emit('jump', type)
}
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
  <nav ref="rootRef" class="jump-menu" aria-label="Jump to section">
    <button
      class="jump-toggle"
      type="button"
      :aria-expanded="open"
      aria-haspopup="true"
      @click="open = !open"
    >
      ☰ Sections
    </button>
    <ul v-if="open" class="jump-list">
      <li v-for="h in hotspots" :key="h.id">
        <button type="button" @click="pick(h.contentType)">
          {{ sectionTitles[h.contentType] }}
        </button>
      </li>
    </ul>
  </nav>
</template>
