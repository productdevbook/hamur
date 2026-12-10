<script setup lang="ts">
import type { VariantProps } from 'class-variance-authority'
import type { HTMLAttributes } from 'vue'
import { RangeCalendar as RangeCalendarPrimitive } from '@hamur/ui-vue/range-calendar'
import { calendarClassName } from '../../styles/calendar.ts'
import { cn } from '../../styles/utils.ts'
import type { buttonVariants } from '../button'
import { CalendarContent } from '../calendar'

// No shadcn item: the Calendar's markup on the range Root, Base UI's ID as slug (BN-331, question 10).\n// `v-model:value` and every Root prop not declared here fall through.
const props = withDefaults(
  defineProps<{
    class?: HTMLAttributes['class']
    visibleMonths?: number
    views?: InstanceType<typeof RangeCalendarPrimitive.Root>['$props']['views']
    buttonVariant?: VariantProps<typeof buttonVariants>['variant']
    showOutsideDays?: boolean
  }>(),
  { showOutsideDays: true },
)
</script>

<template>
  <RangeCalendarPrimitive.Root
    data-slot="range-calendar"
    :class="cn(calendarClassName, props.class)"
    :visible-months="visibleMonths"
    :views="views"
  >
    <slot>
      <CalendarContent
        :months="visibleMonths"
        :button-variant="buttonVariant"
        :show-outside-days="showOutsideDays"
        :views="views !== undefined"
      />
    </slot>
  </RangeCalendarPrimitive.Root>
</template>
