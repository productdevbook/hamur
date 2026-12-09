<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { Rating as RatingPrimitive } from '@hamur/ui-vue/rating'
import {
  ratingItemClassName,
  ratingItemFillClassName,
  ratingItemIconClassName,
} from '../../styles/rating.ts'
import { cn } from '../../styles/utils.ts'

// `value` is declared because the Base UI item requires it; every other Base UI prop falls
// through.
const props = defineProps<{ class?: HTMLAttributes['class']; value: number }>()
</script>

<template>
  <RatingPrimitive.Item
    :value="value"
    data-slot="rating-item"
    :class="cn(ratingItemClassName, props.class)"
  >
    <slot>
      <!-- lucide's Star twice: the outline, and the filled copy cut at --rating-item-fill. -->
      <svg
        v-for="starClass in [ratingItemIconClassName, ratingItemFillClassName]"
        :key="starClass"
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        stroke-width="2"
        stroke-linecap="round"
        stroke-linejoin="round"
        aria-hidden="true"
        :class="starClass"
      >
        <path
          d="M11.525 2.295a.53.53 0 0 1 .95 0l2.31 4.679a2.123 2.123 0 0 0 1.595 1.16l5.166.756a.53.53 0 0 1 .294.904l-3.736 3.638a2.123 2.123 0 0 0-.611 1.878l.882 5.14a.53.53 0 0 1-.771.56l-4.618-2.428a2.122 2.122 0 0 0-1.973 0L6.396 21.01a.53.53 0 0 1-.77-.56l.881-5.139a2.122 2.122 0 0 0-.611-1.879L2.16 9.795a.53.53 0 0 1 .294-.906l5.165-.755a2.122 2.122 0 0 0 1.597-1.16z"
        />
      </svg>
    </slot>
  </RatingPrimitive.Item>
</template>
