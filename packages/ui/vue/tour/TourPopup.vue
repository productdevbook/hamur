<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { Tour as TourPrimitive } from '@hamur/ui-vue/tour'
import { tourPopupClassName } from '../../styles/tour.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <TourPrimitive.Popup
    v-slot="slotProps"
    data-slot="tour-popup"
    :class="cn(tourPopupClassName, props.class)"
  >
    <slot v-bind="slotProps" />
  </TourPrimitive.Popup>
</template>
