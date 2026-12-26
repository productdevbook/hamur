<script setup lang="ts">
import type { VariantProps } from 'class-variance-authority'
import type { HTMLAttributes } from 'vue'
import { DatePicker as DatePickerPrimitive } from '@hamur/ui-vue/date-picker'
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
  <DatePickerPrimitive.Calendar
    data-slot="date-picker-calendar"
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
  </DatePickerPrimitive.Calendar>
</template>
