<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { DateRangePicker as DateRangePickerPrimitive } from '@hamur/ui-vue/date-range-picker'
import { dateRangePickerSeparatorClassName } from '../../styles/date-range-picker.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <DateRangePickerPrimitive.Separator
    data-slot="date-range-picker-separator"
    :class="cn(dateRangePickerSeparatorClassName, props.class)"
  >
    <slot>–</slot>
  </DateRangePickerPrimitive.Separator>
</template>
