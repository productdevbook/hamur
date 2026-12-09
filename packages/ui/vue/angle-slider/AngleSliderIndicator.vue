<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { AngleSlider as AngleSliderPrimitive } from '@hamur/ui-vue/angle-slider'
import { angleSliderIndicatorClassName } from '../../styles/angle-slider.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <AngleSliderPrimitive.Indicator
    data-slot="angle-slider-indicator"
    :class="cn(angleSliderIndicatorClassName, props.class)"
  >
    <slot />
  </AngleSliderPrimitive.Indicator>
</template>
