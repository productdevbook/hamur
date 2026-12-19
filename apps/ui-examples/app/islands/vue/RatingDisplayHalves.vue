<script setup lang="ts">
import { RatingDisplay } from '@hamur/ui-vue/rating-display'
import { play } from './_play'

const rows = [
  { name: 'Trail shoes', value: 4.5, max: 5, note: '212 reviews' },
  { name: 'Rain jacket', value: 3.5, max: 5, note: '64 reviews' },
  { name: 'Route difficulty', value: 2, max: 3, note: 'Moderate' },
]
</script>

<template>
  <div class="stack">
    <div v-for="row in rows" :key="row.name" class="rating-summary">
      <strong class="rating-name">{{ row.name }}</strong>
      <RatingDisplay.Root class="rating" :value="row.value" :max="row.max" v-bind="play('Root')">
        <RatingDisplay.Item
          v-for="star in row.max"
          :key="star"
          :index="star"
          class="rating-item"
          v-bind="play('Item')"
        />
      </RatingDisplay.Root>
      <p class="muted">{{ row.note }}</p>
    </div>
  </div>
</template>
