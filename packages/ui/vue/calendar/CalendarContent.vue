<script setup lang="ts">
import type { VariantProps } from 'class-variance-authority'
import { computed } from 'vue'
import { Calendar as CalendarPrimitive } from '@hamur/ui-vue/calendar'
import {
  calendarCaptionClassName,
  calendarCaptionHeadingClassName,
  calendarCellClassName,
  calendarGridClassName,
  calendarHeadingClassName,
  calendarMonthClassName,
  calendarMonthsClassName,
  calendarNavButtonClassName,
  calendarNavClassName,
  calendarNavIconClassName,
  calendarWeekClassName,
  calendarWeekdayClassName,
  calendarWeekdaysClassName,
} from '../../styles/calendar.ts'
import { cn } from '../../styles/utils.ts'
import { buttonVariants } from '../button'
import CalendarDayButton from './CalendarDayButton.vue'
import CalendarMonthGrid from './CalendarMonthGrid.vue'
import CalendarViewTrigger from './CalendarViewTrigger.vue'
import CalendarYearGrid from './CalendarYearGrid.vue'

// The header and the grids of the Root, shared by Calendar, RangeCalendar and the pickers' calendars.
type Grid = {
  weekdays: { index: number }[]
  weeks: { date: string; outsideMonth: boolean }[][]
}
const gridOf = (slot: unknown) => slot as Grid

const props = withDefaults(
  defineProps<{
    /** How many months to draw: the `visibleMonths` of the Root. */
    months?: number
    buttonVariant?: VariantProps<typeof buttonVariants>['variant']
    showOutsideDays?: boolean
    /** Whether to draw the ViewTrigger and the month and year grids. */
    views?: boolean
  }>(),
  { months: 1, buttonVariant: 'ghost', showOutsideDays: true, views: false },
)

const navClassName = computed(() =>
  cn(buttonVariants({ variant: props.buttonVariant }), calendarNavButtonClassName),
)
</script>

<template>
  <div data-slot="calendar-months" :class="calendarMonthsClassName">
    <div data-slot="calendar-nav" :class="calendarNavClassName">
      <CalendarPrimitive.PrevButton data-slot="calendar-prev-button" :class="navClassName">
        <svg
          xmlns="http://www.w3.org/2000/svg"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="2"
          stroke-linecap="round"
          stroke-linejoin="round"
          aria-hidden="true"
          :class="calendarNavIconClassName"
        >
          <path d="m15 18-6-6 6-6" />
        </svg>
      </CalendarPrimitive.PrevButton>
      <CalendarPrimitive.NextButton data-slot="calendar-next-button" :class="navClassName">
        <svg
          xmlns="http://www.w3.org/2000/svg"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="2"
          stroke-linecap="round"
          stroke-linejoin="round"
          aria-hidden="true"
          :class="calendarNavIconClassName"
        >
          <path d="m9 18 6-6-6-6" />
        </svg>
      </CalendarPrimitive.NextButton>
    </div>
    <div
      v-for="offset in Array.from({ length: months }, (_, index) => index)"
      :key="offset"
      data-slot="calendar-month"
      :class="calendarMonthClassName"
    >
      <div v-if="views" data-slot="calendar-caption" :class="calendarCaptionClassName">
        <CalendarPrimitive.Heading
          :offset="offset"
          data-slot="calendar-heading"
          :class="calendarCaptionHeadingClassName"
        />
        <CalendarViewTrigger v-if="offset === 0" />
      </div>
      <CalendarPrimitive.Heading
        v-else
        :offset="offset"
        data-slot="calendar-heading"
        :class="calendarHeadingClassName"
      />
      <CalendarPrimitive.Grid
        v-slot="slotProps"
        :offset="offset"
        data-slot="calendar-grid"
        :class="calendarGridClassName"
      >
        <CalendarPrimitive.GridHeader>
          <CalendarPrimitive.GridRow :class="calendarWeekdaysClassName">
            <CalendarPrimitive.HeaderCell
              v-for="weekday in gridOf(slotProps).weekdays"
              :key="weekday.index"
              :weekday="weekday.index"
              data-slot="calendar-weekday"
              :class="calendarWeekdayClassName"
            />
          </CalendarPrimitive.GridRow>
        </CalendarPrimitive.GridHeader>
        <CalendarPrimitive.GridBody>
          <CalendarPrimitive.GridRow
            v-for="(week, index) in gridOf(slotProps).weeks"
            :key="index"
            :class="calendarWeekClassName"
          >
            <CalendarPrimitive.Cell
              v-for="day in week"
              :key="day.date"
              :date="day.date"
              data-slot="calendar-cell"
              :class="
                cn(calendarCellClassName, !showOutsideDays && day.outsideMonth && 'invisible')
              "
            >
              <CalendarDayButton v-if="showOutsideDays || !day.outsideMonth" />
            </CalendarPrimitive.Cell>
          </CalendarPrimitive.GridRow>
        </CalendarPrimitive.GridBody>
      </CalendarPrimitive.Grid>
      <CalendarMonthGrid v-if="views" :offset="offset" />
      <CalendarYearGrid v-if="views" :offset="offset" />
    </div>
  </div>
</template>
