<script setup lang="ts">
import { contact } from '@/content'
</script>

<template>
  <div class="section-contact">
    <p class="section-lede">{{ contact.headline }}</p>
    <p>{{ contact.note }}</p>
    <p>
      <a class="button-link" :href="`mailto:${contact.email}`">{{ contact.email }}</a>
    </p>
    <ul class="contact-links">
      <li v-for="l in contact.links" :key="l.url">
        <a :href="l.url" target="_blank" rel="me noopener">{{ l.label }} ↗</a>
      </li>
    </ul>
  </div>
</template>
