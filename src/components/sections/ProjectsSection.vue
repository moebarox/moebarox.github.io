<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from 'vue'
import { projects } from '@/content'
import type { ProjectAction, ProjectShot } from '@/content/schema'

type Project = (typeof projects.projects)[number]

const preview = ref<{ shots: ProjectShot[]; index: number; title: string } | null>(null)
const tall = ref(false)
const shot = computed(() => preview.value?.shots[preview.value.index] ?? null)

function shotsOf(p: Project): ProjectShot[] {
  if (p.gallery?.length) return p.gallery
  return p.image ? [{ src: p.image, caption: p.title }] : []
}

function open(shots: ProjectShot[], title: string, index = 0) {
  if (shots.length) preview.value = { shots, index, title }
}

function step(delta: number) {
  if (!preview.value) return
  const n = preview.value.shots.length
  preview.value.index = (preview.value.index + delta + n) % n
}

// Full-page captures are far taller than the viewport: show them at full
// width inside a scrollable frame instead of shrinking them to a sliver.
function onShotLoad(e: Event) {
  const img = e.target as HTMLImageElement
  tall.value = img.naturalHeight / img.naturalWidth > 3
}

function onKeydown(e: KeyboardEvent) {
  if (!preview.value) return
  if (e.key === 'Escape') {
    preview.value = null
    // Mark the press as consumed so ModalHost (whose listener runs after
    // this one) leaves the modal itself open.
    e.preventDefault()
  } else if (e.key === 'ArrowRight') {
    step(1)
  } else if (e.key === 'ArrowLeft') {
    step(-1)
  }
}
onMounted(() => document.addEventListener('keydown', onKeydown))
onUnmounted(() => document.removeEventListener('keydown', onKeydown))

function onAction(action: ProjectAction, title: string) {
  if (action.kind === 'preview') {
    open([{ src: action.url, caption: title }], title)
  } else {
    window.open(action.url, '_blank', 'noopener')
  }
}

function actionIcon(kind: ProjectAction['kind']) {
  return { demo: '▶', source: '❮❯', preview: '🔍', link: '↗' }[kind]
}
</script>

<template>
  <div class="section-projects">
    <article v-for="p in projects.projects" :key="p.id" class="project">
      <h3>
        {{ p.title }} <span class="project-year">({{ p.year }})</span>
      </h3>
      <img
        v-if="p.image"
        class="project-thumb"
        :src="p.image"
        :alt="`Cover of ${p.title}`"
        loading="lazy"
        width="800"
        height="500"
        @click="open(shotsOf(p), p.title)"
      />
      <p>{{ p.description }}</p>
      <p class="project-tech">
        <span v-for="t in p.tech" :key="t" class="chip">{{ t }}</span>
      </p>
      <p v-if="p.actions.length || p.gallery?.length" class="project-actions">
        <button
          v-if="p.gallery?.length"
          class="action-btn action-gallery"
          type="button"
          @click="open(p.gallery, p.title)"
        >
          <span aria-hidden="true">🖼</span> Screenshots ({{ p.gallery.length }})
        </button>
        <button
          v-for="a in p.actions"
          :key="a.kind + a.url"
          class="action-btn"
          :class="`action-${a.kind}`"
          type="button"
          @click="onAction(a, p.title)"
        >
          <span aria-hidden="true">{{ actionIcon(a.kind) }}</span> {{ a.label }}
        </button>
      </p>
    </article>

    <div
      v-if="preview && shot"
      class="lightbox"
      role="dialog"
      :aria-label="`Preview of ${preview.title}`"
      @click.self="preview = null"
    >
      <figure>
        <div class="lightbox-frame" :class="{ tall }">
          <img :key="shot.src" :src="shot.src" :alt="shot.caption" @load="onShotLoad" />
        </div>
        <figcaption>
          {{ preview.title }} — {{ shot.caption }}
          <span v-if="preview.shots.length > 1" class="lightbox-count">
            {{ preview.index + 1 }} / {{ preview.shots.length }}
          </span>
        </figcaption>
      </figure>
      <template v-if="preview.shots.length > 1">
        <button
          class="modal-close lightbox-nav lightbox-prev"
          type="button"
          aria-label="Previous screenshot"
          @click="step(-1)"
        >
          ‹
        </button>
        <button
          class="modal-close lightbox-nav lightbox-next"
          type="button"
          aria-label="Next screenshot"
          @click="step(1)"
        >
          ›
        </button>
      </template>
      <button
        class="modal-close lightbox-close"
        type="button"
        aria-label="Close preview"
        @click="preview = null"
      >
        ✕
      </button>
    </div>
  </div>
</template>
