<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { Tour as TourPrimitive } from '@hamur/ui-vue/tour'
import { tourTitleClassName } from '../../styles/tour.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <TourPrimitive.Title data-slot="tour-title" :class="cn(tourTitleClassName, props.class)">
    <slot />
  </TourPrimitive.Title>
</template>
