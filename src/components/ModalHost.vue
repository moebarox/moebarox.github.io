<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from 'vue'
import { sectionTitles } from '@/content'
import type { ContentType } from '@/content/schema'
import AboutSection from './sections/AboutSection.vue'
import ResumeSection from './sections/ResumeSection.vue'
import ProjectsSection from './sections/ProjectsSection.vue'
import SkillsSection from './sections/SkillsSection.vue'
import ContactSection from './sections/ContactSection.vue'

const props = defineProps<{ type: ContentType }>()
const emit = defineEmits<{ close: [] }>()

// Generic renderer registry: each modal is a component keyed by contentType
// that renders whatever is in its content file — no per-entry hardcoding.
const sections = {
  about: AboutSection,
  resume: ResumeSection,
  projects: ProjectsSection,
  skills: SkillsSection,
  contact: ContactSection,
} as const

const section = computed(() => sections[props.type])
const dialogRef = ref<HTMLElement | null>(null)
let previouslyFocused: Element | null = null

function onKeydown(e: KeyboardEvent) {
  if (e.key === 'Escape') {
    // An open lightbox (project preview) consumes Escape via preventDefault;
    // in that case this press closes only the lightbox, not the modal.
    if (e.defaultPrevented) return
    emit('close')
    return
  }
  if (e.key !== 'Tab' || !dialogRef.value) return
  // Simple focus trap.
  const focusables = dialogRef.value.querySelectorAll<HTMLElement>(
    'a[href], button, input, [tabindex]:not([tabindex="-1"])',
  )
  if (focusables.length === 0) return
  const first = focusables[0]
  const last = focusables[focusables.length - 1]
  if (e.shiftKey && document.activeElement === first) {
    e.preventDefault()
    last.focus()
  } else if (!e.shiftKey && document.activeElement === last) {
    e.preventDefault()
    first.focus()
  }
}

onMounted(() => {
  previouslyFocused = document.activeElement
  document.addEventListener('keydown', onKeydown)
  requestAnimationFrame(() => dialogRef.value?.querySelector<HTMLElement>('.modal-close')?.focus())
})
onUnmounted(() => {
  document.removeEventListener('keydown', onKeydown)
  if (previouslyFocused instanceof HTMLElement) previouslyFocused.focus()
})
</script>

<template>
  <div class="modal-backdrop" @click.self="emit('close')">
    <div
      ref="dialogRef"
      class="modal"
      role="dialog"
      aria-modal="true"
      :aria-label="sectionTitles[type]"
    >
      <header class="modal-header">
        <h2 class="modal-title">{{ sectionTitles[type] }}</h2>
        <button class="modal-close" type="button" aria-label="Close" @click="emit('close')">
          ✕
        </button>
      </header>
      <div class="modal-body">
        <component :is="section" />
      </div>
    </div>
  </div>
</template>
