<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { ColorPicker as ColorPickerPrimitive } from '@hamur/ui-vue/color-picker'
import { colorPickerClassName } from '../../styles/color-picker.ts'
import { cn } from '../../styles/utils.ts'

// No shadcn item: one name per Base UI part (BN-331, question 10). The app writes the popup as
// `ColorPickerPortal` > `ColorPickerPositioner` > `ColorPickerPopup`, as the headless anatomy has
// it; `v-model:value` and every Base UI prop fall through.
const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <ColorPickerPrimitive.Root
    data-slot="color-picker"
    :class="cn(colorPickerClassName, props.class)"
  >
    <slot />
  </ColorPickerPrimitive.Root>
</template>
