<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { Tour as TourPrimitive } from '@hamur/ui-vue/tour'
import { tourArrowClassName } from '../../styles/tour.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <TourPrimitive.Arrow data-slot="tour-arrow" :class="cn(tourArrowClassName, props.class)">
    <slot />
  </TourPrimitive.Arrow>
</template>
