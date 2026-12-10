<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { Tour as TourPrimitive } from '@hamur/ui-vue/tour'
import { tourSpotlightClassName } from '../../styles/tour.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <TourPrimitive.Spotlight
    data-slot="tour-spotlight"
    :class="cn(tourSpotlightClassName, props.class)"
  >
    <slot />
  </TourPrimitive.Spotlight>
</template>
