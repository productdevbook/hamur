<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { AngleSlider as AngleSliderPrimitive } from '@hamur/ui-vue/angle-slider'
import { angleSliderThumbClassName } from '../../styles/angle-slider.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <AngleSliderPrimitive.Thumb
    data-slot="angle-slider-thumb"
    :class="cn(angleSliderThumbClassName, props.class)"
  >
    <slot />
  </AngleSliderPrimitive.Thumb>
</template>
