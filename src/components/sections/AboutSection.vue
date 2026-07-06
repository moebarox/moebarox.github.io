<script setup lang="ts">
import { about } from '@/content'
</script>

<template>
  <div class="section-about">
    <p class="section-lede">{{ about.tagline }}</p>
    <p v-for="(p, i) in about.bio" :key="i">{{ p }}</p>
    <dl class="facts">
      <div v-for="f in about.facts" :key="f.label" class="fact">
        <dt>{{ f.label }}</dt>
        <dd>{{ f.value }}</dd>
      </div>
    </dl>
  </div>
</template>
