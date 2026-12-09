<script setup lang="ts">
import { Rating, RatingClear, RatingItem, RatingValue } from '@/components/ui/rating'

const stars = [1, 2, 3, 4, 5]
</script>

<!-- shadcn has no Rating; the content follows the headless Rating's demo. -->
<template>
  <Rating aria-label="Rating" :step="0.5" :default-value="3.5">
    <RatingItem v-for="star in stars" :key="star" :value="star" />
    <RatingValue />
    <RatingClear />
  </Rating>
</template>
