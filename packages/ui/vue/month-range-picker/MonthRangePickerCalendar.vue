<script setup lang="ts">
import type { VariantProps } from 'class-variance-authority'
import type { HTMLAttributes } from 'vue'
import { MonthRangePicker as MonthRangePickerPrimitive } from '@hamur/ui-vue/month-range-picker'
import { monthCalendarClassName } from '../../styles/month-calendar.ts'
import { cn } from '../../styles/utils.ts'
import type { buttonVariants } from '../button'
import { MonthCalendarContent } from '../month-calendar'

// `years` is the Root's `visibleYears`, which the Calendar part cannot read.
const props = defineProps<{
  class?: HTMLAttributes['class']
  years?: number
  buttonVariant?: VariantProps<typeof buttonVariants>['variant']
}>()
</script>

<template>
  <MonthRangePickerPrimitive.Calendar
    data-slot="month-range-picker-calendar"
    :class="cn(monthCalendarClassName, props.class)"
  >
    <slot>
      <MonthCalendarContent :years="years" :button-variant="buttonVariant" />
    </slot>
  </MonthRangePickerPrimitive.Calendar>
</template>
