<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { AngleSlider as AngleSliderPrimitive } from '@hamur/ui-vue/angle-slider'
import { angleSliderClassName } from '../../styles/angle-slider.ts'
import { cn } from '../../styles/utils.ts'

// No shadcn item: Base UI's component ID as slug (docs/design/log/angle-slider.md, decision 56).
// `v-model:value` and every Base UI prop fall through.
const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <AngleSliderPrimitive.Root
    data-slot="angle-slider"
    :class="cn(angleSliderClassName, props.class)"
  >
    <slot />
  </AngleSliderPrimitive.Root>
</template>
