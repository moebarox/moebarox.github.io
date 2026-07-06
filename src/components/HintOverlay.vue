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
    <template v-if="touch">Tap or drag to explore — walk into a glowing circle to open it</template>
    <template v-else>Move your cursor to explore — walk into a glowing circle to open it</template>
  </p>
</template>
