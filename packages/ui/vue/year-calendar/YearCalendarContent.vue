<script setup lang="ts">
import type { VariantProps } from 'class-variance-authority'
import { yearCalendarNavClassName, yearCalendarPageClassName } from '../../styles/year-calendar.ts'
import type { buttonVariants } from '../button'
import YearCalendarHeading from './YearCalendarHeading.vue'
import YearCalendarNextButton from './YearCalendarNextButton.vue'
import YearCalendarPrevButton from './YearCalendarPrevButton.vue'
import YearCalendarYearGrid from './YearCalendarYearGrid.vue'

// The header and the grid of the Root, shared by YearRangeCalendar and the year pickers' calendars.
withDefaults(defineProps<{ buttonVariant?: VariantProps<typeof buttonVariants>['variant'] }>(), {
  buttonVariant: 'ghost',
})
</script>

<template>
  <div data-slot="year-calendar-page" :class="yearCalendarPageClassName">
    <div data-slot="year-calendar-nav" :class="yearCalendarNavClassName">
      <YearCalendarPrevButton :variant="buttonVariant" />
      <YearCalendarNextButton :variant="buttonVariant" />
    </div>
    <YearCalendarHeading />
    <YearCalendarYearGrid />
  </div>
</template>
