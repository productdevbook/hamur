<script setup lang="ts">
import { WheelPicker as WheelPickerPrimitive } from '@hamur/ui-vue/wheel-picker'
import { wheelPickerColumnLabelClassName } from '../../styles/wheel-picker.ts'
import { cn } from '../../styles/utils.ts'
import type { HTMLAttributes } from 'vue'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <WheelPickerPrimitive.ColumnLabel
    data-slot="wheel-picker-column-label"
    :class="cn(wheelPickerColumnLabelClassName, props.class)"
  >
    <slot />
  </WheelPickerPrimitive.ColumnLabel>
</template>
