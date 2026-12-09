<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { ColorSwatchPicker as ColorSwatchPickerPrimitive } from '@hamur/ui-vue/color-swatch-picker'
import { colorSwatchPickerClassName } from '../../styles/color-swatch-picker.ts'
import { cn } from '../../styles/utils.ts'

// No shadcn item: one name per Base UI part (BN-331, question 10). `v-model:value` and every Base
// UI prop fall through.
const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <ColorSwatchPickerPrimitive.Root
    data-slot="color-swatch-picker"
    :class="cn(colorSwatchPickerClassName, props.class)"
  >
    <slot />
  </ColorSwatchPickerPrimitive.Root>
</template>
