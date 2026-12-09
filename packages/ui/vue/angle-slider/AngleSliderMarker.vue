<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { AngleSlider as AngleSliderPrimitive } from '@hamur/ui-vue/angle-slider'
import { angleSliderMarkerClassName } from '../../styles/angle-slider.ts'
import { cn } from '../../styles/utils.ts'

// `value` is declared because the Base UI part requires it.
const props = defineProps<{ class?: HTMLAttributes['class']; value: number }>()
</script>

<template>
  <AngleSliderPrimitive.Marker
    :value="value"
    data-slot="angle-slider-marker"
    :class="cn(angleSliderMarkerClassName, props.class)"
  >
    <slot />
  </AngleSliderPrimitive.Marker>
</template>
