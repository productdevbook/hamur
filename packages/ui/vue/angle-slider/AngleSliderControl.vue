<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { AngleSlider as AngleSliderPrimitive } from '@hamur/ui-vue/angle-slider'
import { angleSliderControlClassName } from '../../styles/angle-slider.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <AngleSliderPrimitive.Control
    data-slot="angle-slider-control"
    :class="cn(angleSliderControlClassName, props.class)"
  >
    <slot />
  </AngleSliderPrimitive.Control>
</template>
