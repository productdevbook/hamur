<script setup lang="ts">
import { ref } from 'vue'
import { Rating } from '@hamur/ui-vue/rating'

const stars = [1, 2, 3, 4, 5]
const value = ref<number | null>(2.5)
const preview = ref<number | null>(null)
</script>

<template>
  <div class="field">
    <span id="rating-half-label" class="rating-label">Sound quality</span>
    <Rating.Root
      class="rating"
      :step="0.5"
      :value="value"
      aria-labelledby="rating-half-label"
      @value-change="(next: number | null) => (value = next)"
      @preview-value-change="(next: number | null) => (preview = next)"
    >
      <Rating.Item v-for="star in stars" :key="star" :value="star" class="rating-item" />
      <Rating.Value class="rating-value" />
    </Rating.Root>
    <p class="muted">Value: {{ value ?? 'none' }}. Preview: {{ preview ?? 'none' }}.</p>
  </div>
</template>
