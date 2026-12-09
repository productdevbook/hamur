<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { Tour as TourPrimitive } from '@hamur/ui-vue/tour'
import { tourBackdropClassName } from '../../styles/tour.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <TourPrimitive.Backdrop data-slot="tour-backdrop" :class="cn(tourBackdropClassName, props.class)">
    <slot />
  </TourPrimitive.Backdrop>
</template>
