<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { DateRangePicker as DateRangePickerPrimitive } from '@hamur/ui-vue/date-range-picker'
import { dateRangePickerControlClassName } from '../../styles/date-range-picker.ts'
import { datePickerControlClassName } from '../../styles/date-picker.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <DateRangePickerPrimitive.Control
    data-slot="date-range-picker-control"
    :class="cn(datePickerControlClassName, dateRangePickerControlClassName, props.class)"
  >
    <slot />
  </DateRangePickerPrimitive.Control>
</template>
