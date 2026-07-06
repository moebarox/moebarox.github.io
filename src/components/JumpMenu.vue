<script setup lang="ts">
import { nextTick, onMounted, onUnmounted, ref } from 'vue'
import { hotspots, sectionTitles } from '@/content'
import type { ContentType } from '@/content/schema'
import { state } from '@/state'

const emit = defineEmits<{ jump: [type: ContentType] }>()
const open = ref(false)
const rootRef = ref<HTMLElement | null>(null)
const listRef = ref<HTMLElement | null>(null)
const toggleRef = ref<HTMLButtonElement | null>(null)

function items(): HTMLButtonElement[] {
  return Array.from(listRef.value?.querySelectorAll('button') ?? [])
}

async function setOpen(v: boolean, focusFirst = false) {
  open.value = v
  if (v && focusFirst) {
    await nextTick()
    items()[0]?.focus()
  }
}

function pick(type: ContentType) {
  void setOpen(false)
  emit('jump', type)
}

function onDocClick(e: MouseEvent) {
  if (open.value && rootRef.value && !rootRef.value.contains(e.target as Node)) {
    void setOpen(false)
  }
}

/** Arrow keys cycle through the open menu's items. */
function onMenuKeydown(e: KeyboardEvent) {
  if (!open.value) return
  if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return
  e.preventDefault()
  const list = items()
  if (list.length === 0) return
  const idx = list.indexOf(document.activeElement as HTMLButtonElement)
  const dir = e.key === 'ArrowDown' ? 1 : -1
  const next = list[(idx + dir + list.length) % list.length]
  next.focus()
}

function onGlobalKeydown(e: KeyboardEvent) {
  if (e.key === 'Escape' && open.value) {
    void setOpen(false)
    toggleRef.value?.focus()
    e.stopPropagation()
    return
  }
  // "M" toggles the sections menu from anywhere in the world view.
  if ((e.key === 'm' || e.key === 'M') && !state.activeModal) {
    const el = e.target as HTMLElement | null
    if (el?.closest('input, textarea, select')) return
    e.preventDefault()
    void setOpen(!open.value, true)
  }
}

onMounted(() => {
  document.addEventListener('click', onDocClick)
  document.addEventListener('keydown', onGlobalKeydown)
})
onUnmounted(() => {
  document.removeEventListener('click', onDocClick)
  document.removeEventListener('keydown', onGlobalKeydown)
})
</script>

<template>
  <nav ref="rootRef" class="jump-menu" aria-label="Jump to section" @keydown="onMenuKeydown">
    <button
      ref="toggleRef"
      class="jump-toggle"
      type="button"
      :aria-expanded="open"
      aria-haspopup="true"
      aria-keyshortcuts="m"
      @click="setOpen(!open, true)"
    >
      ☰ Sections <kbd class="kbd-hint">M</kbd>
    </button>
    <ul v-if="open" ref="listRef" class="jump-list">
      <li v-for="h in hotspots" :key="h.id">
        <button type="button" @click="pick(h.contentType)">
          {{ sectionTitles[h.contentType] }}
        </button>
      </li>
    </ul>
  </nav>
</template>
