<script setup lang="ts">
import type { VariantProps } from 'class-variance-authority'
import type { HTMLAttributes } from 'vue'
import { DateRangePicker as DateRangePickerPrimitive } from '@hamur/ui-vue/date-range-picker'
import { calendarClassName } from '../../styles/calendar.ts'
import { cn } from '../../styles/utils.ts'
import type { buttonVariants } from '../button'
import { CalendarContent } from '../calendar'

// `months` is the Root's `visibleMonths`, which the Calendar part cannot read.
const props = withDefaults(
  defineProps<{
    class?: HTMLAttributes['class']
    views?: boolean
    months?: number
    buttonVariant?: VariantProps<typeof buttonVariants>['variant']
    showOutsideDays?: boolean
  }>(),
  { showOutsideDays: true },
)
</script>

<template>
  <DateRangePickerPrimitive.Calendar
    data-slot="date-range-picker-calendar"
    :class="cn(calendarClassName, props.class)"
  >
    <slot>
      <CalendarContent
        :views="views"
        :months="months"
        :button-variant="buttonVariant"
        :show-outside-days="showOutsideDays"
      />
    </slot>
  </DateRangePickerPrimitive.Calendar>
</template>
