<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { Rating as RatingPrimitive } from '@hamur/ui-vue/rating'
import { ratingClearClassName } from '../../styles/rating.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <RatingPrimitive.Clear data-slot="rating-clear" :class="cn(ratingClearClassName, props.class)">
    <slot>
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        stroke-width="2"
        stroke-linecap="round"
        stroke-linejoin="round"
        aria-hidden="true"
      >
        <path d="M18 6 6 18" />
        <path d="m6 6 12 12" />
      </svg>
    </slot>
  </RatingPrimitive.Clear>
</template>
