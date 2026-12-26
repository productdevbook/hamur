<script setup lang="ts">
import { WheelPicker as WheelPickerPrimitive } from '@hamur/ui-vue/wheel-picker'
import { wheelPickerItemClassName } from '../../styles/wheel-picker.ts'
import { cn } from '../../styles/utils.ts'
import type { HTMLAttributes } from 'vue'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <WheelPickerPrimitive.Item
    data-slot="wheel-picker-item"
    :class="cn(wheelPickerItemClassName, props.class)"
    ><slot
  /></WheelPickerPrimitive.Item>
</template>
