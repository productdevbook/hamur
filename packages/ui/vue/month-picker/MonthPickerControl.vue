<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { MonthPicker as MonthPickerPrimitive } from '@hamur/ui-vue/month-picker'
import { monthPickerControlClassName } from '../../styles/month-picker.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <MonthPickerPrimitive.Control
    data-slot="month-picker-control"
    :class="cn(monthPickerControlClassName, props.class)"
  >
    <slot />
  </MonthPickerPrimitive.Control>
</template>
