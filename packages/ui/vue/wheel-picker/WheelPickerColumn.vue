<script setup lang="ts">
import { WheelPicker as WheelPickerPrimitive } from '@hamur/ui-vue/wheel-picker'
import { wheelPickerColumnClassName } from '../../styles/wheel-picker.ts'
import { cn } from '../../styles/utils.ts'
import type { HTMLAttributes } from 'vue'

const props = defineProps<{ items: readonly unknown[]; class?: HTMLAttributes['class'] }>()
</script>

<template>
  <WheelPickerPrimitive.Column
    v-slot="data"
    :items="props.items"
    data-slot="wheel-picker-column"
    :class="cn(wheelPickerColumnClassName, props.class)"
  >
    <slot v-bind="data" />
  </WheelPickerPrimitive.Column>
</template>
