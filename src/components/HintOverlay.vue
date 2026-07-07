<script setup lang="ts">
import { onMounted, ref } from 'vue'

const emit = defineEmits<{ start: [] }>()
const visible = ref(false)
const touch = matchMedia('(pointer: coarse)').matches

onMounted(() => {
  // Fade in after mount; App removes the whole component on first move.
  requestAnimationFrame(() => (visible.value = true))
})
</script>

<template>
  <div class="hint-overlay" :class="{ visible }">
    <p class="hint-text" aria-hidden="true">
      <span class="hint-icon">✦</span>
      <template v-if="touch"
        >Tap or drag to explore — stand in a glowing circle, then tap Open</template
      >
      <template v-else
        >Move your cursor to explore — stand in a glowing circle and press Enter</template
      >
    </p>
    <!-- A real user gesture: dismisses the hint and unlocks ambient audio. -->
    <button class="hint-start" type="button" @click="emit('start')">▶ Start exploring</button>
  </div>
</template>
