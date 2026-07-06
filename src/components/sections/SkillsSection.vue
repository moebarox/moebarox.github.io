<script setup lang="ts">
import { skills } from '@/content'
</script>

<template>
  <div class="section-skills">
    <div v-for="cat in skills.categories" :key="cat.name" class="skill-category">
      <h3>{{ cat.name }}</h3>
      <p>
        <span v-for="s in cat.skills" :key="s" class="chip">{{ s }}</span>
      </p>
    </div>
  </div>
</template>
