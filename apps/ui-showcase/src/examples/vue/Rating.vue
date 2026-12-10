<script setup lang="ts">
import { Rating } from '@hamur/ui-vue/rating'
import { play } from '../play'

const stars = [1, 2, 3, 4, 5]
</script>

<template>
  <div class="field">
    <span id="rating-recipe-label" class="rating-label">Rate this recipe</span>
    <Rating.Root
      class="rating"
      :default-value="3"
      aria-labelledby="rating-recipe-label"
      v-bind="play('Root')"
    >
      <Rating.Item
        v-for="star in stars"
        :key="star"
        :value="star"
        class="rating-item"
        v-bind="play('Item')"
      />
      <Rating.Value class="rating-value" v-bind="play('Value')" />
      <Rating.Clear class="button rating-clear" v-bind="play('Clear')">Clear</Rating.Clear>
    </Rating.Root>
  </div>
</template>
