<script setup lang="ts">
import { ref } from 'vue'
import { hotspots, sectionTitles } from '@/content'
import type { ContentType } from '@/content/schema'
import { usePopMenu } from '@/composables/usePopMenu'

const emit = defineEmits<{ jump: [type: ContentType] }>()
const rootRef = ref<HTMLElement | null>(null)
const toggleRef = ref<HTMLButtonElement | null>(null)
const panelRef = ref<HTMLElement | null>(null)

const { open, setOpen, onMenuKeydown } = usePopMenu({
  hotkey: 'm',
  rootRef,
  toggleRef,
  panelRef,
  focusableSelector: 'button',
})

function pick(type: ContentType) {
  void setOpen(false)
  emit('jump', type)
}
</script>

<template>
  <nav ref="rootRef" class="jump-menu" aria-label="Jump to section" @keydown="onMenuKeydown">
    <button
      ref="toggleRef"
      class="jump-toggle ui-chip"
      type="button"
      :aria-expanded="open"
      aria-haspopup="true"
      aria-keyshortcuts="m"
      @click="setOpen(!open, true)"
    >
      <svg class="ui-icon" viewBox="0 0 24 24" aria-hidden="true">
        <path
          d="M4 6h16M4 12h16M4 18h10"
          fill="none"
          stroke="currentColor"
          stroke-width="2.2"
          stroke-linecap="round"
        />
      </svg>
      Sections <kbd class="kbd-hint">M</kbd>
    </button>
    <ul v-if="open" ref="panelRef" class="jump-list">
      <li v-for="h in hotspots" :key="h.id">
        <button type="button" @click="pick(h.contentType)">
          {{ sectionTitles[h.contentType] }}
        </button>
      </li>
    </ul>
  </nav>
</template>
