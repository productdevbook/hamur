<script setup lang="ts">
import { RatingDisplay } from '@hamur/ui-vue/rating-display'
import { play } from '../play'

const stars = [1, 2, 3, 4, 5]
</script>

<template>
  <div class="rating-summary">
    <RatingDisplay.Root class="rating" :value="4.3" v-bind="play('Root')">
      <RatingDisplay.Item
        v-for="star in stars"
        :key="star"
        :index="star"
        class="rating-item"
        v-bind="play('Item')"
      />
    </RatingDisplay.Root>
    <p class="muted"><span aria-hidden="true">4.3 · </span>128 reviews</p>
  </div>
</template>
