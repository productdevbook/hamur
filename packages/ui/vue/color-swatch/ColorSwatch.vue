<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { ColorSwatch as ColorSwatchPrimitive } from '@hamur/ui-vue/color-swatch'
import { colorSwatchClassName } from '../../styles/color-swatch.ts'
import { cn } from '../../styles/utils.ts'

// No shadcn item: one name per Base UI part (BN-331, question 10). `color` and every other Base
// UI prop fall through.
const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <ColorSwatchPrimitive.Root
    data-slot="color-swatch"
    :class="cn(colorSwatchClassName, props.class)"
  >
    <slot />
  </ColorSwatchPrimitive.Root>
</template>
