<script setup lang="ts">
import { RatingDisplay, RatingDisplayItem } from '@/components/ui/rating-display'

const stars = [1, 2, 3, 4, 5]
</script>

<!-- shadcn has no Rating Display; the content follows the headless Rating Display's demo. -->
<template>
  <RatingDisplay :value="4.3">
    <RatingDisplayItem v-for="star in stars" :key="star" :index="star" />
  </RatingDisplay>
</template>
