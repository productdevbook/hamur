<script setup lang="ts">
import type { VariantProps } from 'class-variance-authority'
import {
  monthCalendarCaptionClassName,
  monthCalendarNavClassName,
  monthCalendarPageClassName,
  monthCalendarPagesClassName,
} from '../../styles/month-calendar.ts'
import type { buttonVariants } from '../button'
import MonthCalendarHeading from './MonthCalendarHeading.vue'
import MonthCalendarMonthGrid from './MonthCalendarMonthGrid.vue'
import MonthCalendarNextButton from './MonthCalendarNextButton.vue'
import MonthCalendarPrevButton from './MonthCalendarPrevButton.vue'
import MonthCalendarViewTrigger from './MonthCalendarViewTrigger.vue'
import MonthCalendarYearGrid from './MonthCalendarYearGrid.vue'

// The header and the grids of the Root, shared by MonthRangeCalendar and the month pickers' calendars.
withDefaults(
  defineProps<{
    /** How many years to draw: the `visibleYears` of the Root. */
    years?: number
    buttonVariant?: VariantProps<typeof buttonVariants>['variant']
  }>(),
  { years: 1, buttonVariant: 'ghost' },
)
</script>

<template>
  <div data-slot="month-calendar-pages" :class="monthCalendarPagesClassName">
    <div data-slot="month-calendar-nav" :class="monthCalendarNavClassName">
      <MonthCalendarPrevButton :variant="buttonVariant" />
      <MonthCalendarNextButton :variant="buttonVariant" />
    </div>
    <div
      v-for="offset in Array.from({ length: years }, (_, index) => index)"
      :key="offset"
      data-slot="month-calendar-page"
      :class="monthCalendarPageClassName"
    >
      <div data-slot="month-calendar-caption" :class="monthCalendarCaptionClassName">
        <MonthCalendarHeading :offset="offset" />
        <MonthCalendarViewTrigger v-if="offset === 0" />
      </div>
      <MonthCalendarMonthGrid :offset="offset" />
      <MonthCalendarYearGrid :offset="offset" />
    </div>
  </div>
</template>
