<script setup lang="ts">
import { projects } from '@/content'
</script>

<template>
  <div class="section-projects">
    <article v-for="p in projects.projects" :key="p.id" class="project">
      <h3>{{ p.title }} <span class="project-year">({{ p.year }})</span></h3>
      <img v-if="p.image" :src="p.image" :alt="`Screenshot of ${p.title}`" loading="lazy" />
      <p>{{ p.description }}</p>
      <p class="project-tech">
        <span v-for="t in p.tech" :key="t" class="chip">{{ t }}</span>
      </p>
      <p class="project-links">
        <a v-for="l in p.links" :key="l.url" :href="l.url" target="_blank" rel="noopener">
          {{ l.label }} ↗
        </a>
      </p>
    </article>
  </div>
</template>
