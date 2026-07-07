<script setup lang="ts">
import { onMounted, onUnmounted, ref } from 'vue'
import { projects } from '@/content'
import type { ProjectAction } from '@/content/schema'

const preview = ref<{ url: string; title: string } | null>(null)

function onKeydown(e: KeyboardEvent) {
  if (e.key === 'Escape' && preview.value) {
    preview.value = null
    // Mark the press as consumed so ModalHost (whose listener runs after
    // this one) leaves the modal itself open.
    e.preventDefault()
  }
}
onMounted(() => document.addEventListener('keydown', onKeydown))
onUnmounted(() => document.removeEventListener('keydown', onKeydown))

function onAction(action: ProjectAction, title: string) {
  if (action.kind === 'preview') {
    preview.value = { url: action.url, title }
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
        @click="preview = { url: p.image, title: p.title }"
      />
      <p>{{ p.description }}</p>
      <p class="project-tech">
        <span v-for="t in p.tech" :key="t" class="chip">{{ t }}</span>
      </p>
      <p v-if="p.actions.length" class="project-actions">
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
      v-if="preview"
      class="lightbox"
      role="dialog"
      :aria-label="`Preview of ${preview.title}`"
      @click.self="preview = null"
    >
      <figure>
        <img :src="preview.url" :alt="`Preview of ${preview.title}`" />
        <figcaption>{{ preview.title }}</figcaption>
      </figure>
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
