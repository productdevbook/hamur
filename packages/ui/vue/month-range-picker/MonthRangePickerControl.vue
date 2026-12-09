<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { MonthRangePicker as MonthRangePickerPrimitive } from '@hamur/ui-vue/month-range-picker'
import { monthRangePickerControlClassName } from '../../styles/month-range-picker.ts'
import { monthPickerControlClassName } from '../../styles/month-picker.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <MonthRangePickerPrimitive.Control
    data-slot="month-range-picker-control"
    :class="cn(monthPickerControlClassName, monthRangePickerControlClassName, props.class)"
  >
    <slot />
  </MonthRangePickerPrimitive.Control>
</template>
