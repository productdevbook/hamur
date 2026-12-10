<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { h, useAttrs, useSlots } from 'vue'
import { Rating as RatingPrimitive } from '@hamur/ui-vue/rating'
import { ratingValueClassName } from '../../styles/rating.ts'
import { cn } from '../../styles/utils.ts'

defineOptions({ inheritAttrs: false })

const props = defineProps<{ class?: HTMLAttributes['class'] }>()

const attrs = useAttrs()
const slots = useSlots()

// The slots go to the Base UI part as they are: it calls the default slot with the value and the
// hover preview, and shows "3 out of 5" only when there is none.
const element = () =>
  h(
    RatingPrimitive.Value,
    { 'data-slot': 'rating-value', ...attrs, class: cn(ratingValueClassName, props.class) },
    slots,
  )
</script>

<template>
  <component :is="element()" />
</template>
