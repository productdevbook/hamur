<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { RatingDisplay as RatingDisplayPrimitive } from '@hamur/ui-vue/rating-display'
import { ratingDisplayClassName } from '../../styles/rating-display.ts'
import { cn } from '../../styles/utils.ts'

// No shadcn item: one name per Base UI part (BN-331, question 10). The slot holds one
// `RatingDisplayItem` per star. `value` is declared because the Base UI root requires it.
const props = defineProps<{ class?: HTMLAttributes['class']; value: number }>()
</script>

<template>
  <RatingDisplayPrimitive.Root
    :value="value"
    data-slot="rating-display"
    :class="cn(ratingDisplayClassName, props.class)"
  >
    <slot />
  </RatingDisplayPrimitive.Root>
</template>
