<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { Tour as TourPrimitive } from '@hamur/ui-vue/tour'
import { tourProgressClassName } from '../../styles/tour.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <TourPrimitive.Progress data-slot="tour-progress" :class="cn(tourProgressClassName, props.class)">
    <template v-if="$slots.default" #default="state">
      <slot v-bind="state" />
    </template>
  </TourPrimitive.Progress>
</template>
