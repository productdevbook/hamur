<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { AngleSlider as AngleSliderPrimitive } from '@hamur/ui-vue/angle-slider'
import { angleSliderLabelClassName } from '../../styles/angle-slider.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <AngleSliderPrimitive.Label
    data-slot="angle-slider-label"
    :class="cn(angleSliderLabelClassName, props.class)"
  >
    <slot />
  </AngleSliderPrimitive.Label>
</template>
