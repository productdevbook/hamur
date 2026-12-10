<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { Rating as RatingPrimitive } from '@hamur/ui-vue/rating'
import { ratingClassName } from '../../styles/rating.ts'
import { cn } from '../../styles/utils.ts'

// No shadcn item: one name per Base UI part (BN-331, question 10). The slot holds one
// `RatingItem` per star, as the headless anatomy has it; `v-model:value` and every Base UI prop
// fall through.
const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <RatingPrimitive.Root data-slot="rating" :class="cn(ratingClassName, props.class)">
    <slot />
  </RatingPrimitive.Root>
</template>
