<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { Tour as TourPrimitive } from '@hamur/ui-vue/tour'
import { tourDescriptionClassName } from '../../styles/tour.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <TourPrimitive.Description
    data-slot="tour-description"
    :class="cn(tourDescriptionClassName, props.class)"
  >
    <slot />
  </TourPrimitive.Description>
</template>
