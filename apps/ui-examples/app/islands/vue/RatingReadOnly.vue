<script setup lang="ts">
import { Rating } from '@hamur/ui-vue/rating'

const stars = [1, 2, 3, 4, 5]
</script>

<template>
  <div class="stack">
    <div class="field">
      <span id="rating-read-only-label" class="rating-label">Your last rating (read-only)</span>
      <Rating.Root
        class="rating"
        read-only
        :default-value="4"
        aria-labelledby="rating-read-only-label"
      >
        <Rating.Item v-for="star in stars" :key="star" :value="star" class="rating-item" />
        <Rating.Value class="rating-value" />
      </Rating.Root>
    </div>
    <div class="field">
      <span id="rating-disabled-label" class="rating-label">
        Delivery (disabled until it arrives)
      </span>
      <Rating.Root
        class="rating"
        disabled
        :default-value="2"
        aria-labelledby="rating-disabled-label"
      >
        <Rating.Item v-for="star in stars" :key="star" :value="star" class="rating-item" />
        <Rating.Value class="rating-value" />
      </Rating.Root>
    </div>
  </div>
</template>
