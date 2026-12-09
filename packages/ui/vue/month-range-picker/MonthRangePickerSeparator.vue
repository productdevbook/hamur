<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { MonthRangePicker as MonthRangePickerPrimitive } from '@hamur/ui-vue/month-range-picker'
import { monthRangePickerSeparatorClassName } from '../../styles/month-range-picker.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <MonthRangePickerPrimitive.Separator
    data-slot="month-range-picker-separator"
    :class="cn(monthRangePickerSeparatorClassName, props.class)"
  >
    <slot>–</slot>
  </MonthRangePickerPrimitive.Separator>
</template>
