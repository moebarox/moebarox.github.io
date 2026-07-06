<script setup lang="ts">
import { onMounted, ref } from 'vue'

const visible = ref(false)
const touch = matchMedia('(pointer: coarse)').matches

onMounted(() => {
  // Fade in after mount; App removes the whole component on first move.
  requestAnimationFrame(() => (visible.value = true))
})
</script>

<template>
  <p class="hint-overlay" :class="{ visible }" aria-hidden="true">
    <span class="hint-icon">✦</span>
    <template v-if="touch">Tap or drag to explore — stand in a glowing circle, then tap Open</template>
    <template v-else>Move your cursor to explore — stand in a glowing circle and press Enter</template>
  </p>
</template>
