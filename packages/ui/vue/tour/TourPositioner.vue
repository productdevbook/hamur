<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { Tour as TourPrimitive } from '@hamur/ui-vue/tour'
import { tourPositionerClassName } from '../../styles/tour.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <TourPrimitive.Positioner
    data-slot="tour-positioner"
    :class="cn(tourPositionerClassName, props.class)"
  >
    <slot />
  </TourPrimitive.Positioner>
</template>
