<script setup lang="ts">
import type { VariantProps } from 'class-variance-authority'
import type { HTMLAttributes } from 'vue'
import { YearRangePicker as YearRangePickerPrimitive } from '@hamur/ui-vue/year-range-picker'
import { yearCalendarClassName } from '../../styles/year-calendar.ts'
import { cn } from '../../styles/utils.ts'
import type { buttonVariants } from '../button'
import { YearCalendarContent } from '../year-calendar'

const props = defineProps<{
  class?: HTMLAttributes['class']
  buttonVariant?: VariantProps<typeof buttonVariants>['variant']
}>()
</script>

<template>
  <YearRangePickerPrimitive.Calendar
    data-slot="year-range-picker-calendar"
    :class="cn(yearCalendarClassName, props.class)"
  >
    <slot>
      <YearCalendarContent :button-variant="buttonVariant" />
    </slot>
  </YearRangePickerPrimitive.Calendar>
</template>
