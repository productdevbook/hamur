<script setup lang="ts">
import {
  weekCalendarMonthClassName,
  weekCalendarMonthsClassName,
  weekCalendarNavClassName,
  weekCalendarWeekdaysClassName,
} from '../../styles/week-calendar.ts'
import WeekCalendarCell from './WeekCalendarCell.vue'
import WeekCalendarDay from './WeekCalendarDay.vue'
import WeekCalendarGrid from './WeekCalendarGrid.vue'
import WeekCalendarGridBody from './WeekCalendarGridBody.vue'
import WeekCalendarGridHeader from './WeekCalendarGridHeader.vue'
import WeekCalendarGridRow from './WeekCalendarGridRow.vue'
import WeekCalendarHeaderCell from './WeekCalendarHeaderCell.vue'
import WeekCalendarHeading from './WeekCalendarHeading.vue'
import WeekCalendarNextButton from './WeekCalendarNextButton.vue'
import WeekCalendarPrevButton from './WeekCalendarPrevButton.vue'
import WeekCalendarRow from './WeekCalendarRow.vue'
import WeekCalendarWeekNumber from './WeekCalendarWeekNumber.vue'
import WeekCalendarWeekNumberHeaderCell from './WeekCalendarWeekNumberHeaderCell.vue'
</script>

<template>
  <div data-slot="week-calendar-months" :class="weekCalendarMonthsClassName">
    <div data-slot="week-calendar-nav" :class="weekCalendarNavClassName">
      <WeekCalendarPrevButton />
      <WeekCalendarNextButton />
    </div>
    <div data-slot="week-calendar-month" :class="weekCalendarMonthClassName">
      <WeekCalendarHeading />
      <WeekCalendarGrid v-slot="{ weekdays, weeks }">
        <WeekCalendarGridHeader>
          <WeekCalendarGridRow :class="weekCalendarWeekdaysClassName">
            <WeekCalendarWeekNumberHeaderCell />
            <WeekCalendarHeaderCell
              v-for="weekday in weekdays"
              :key="weekday.index"
              :weekday="weekday.index"
            />
          </WeekCalendarGridRow>
        </WeekCalendarGridHeader>
        <WeekCalendarGridBody>
          <WeekCalendarRow v-for="{ week, days } in weeks" :key="week.start" :value="week.start">
            <WeekCalendarWeekNumber />
            <WeekCalendarCell v-for="day in days" :key="day.date" :date="day.date">
              <WeekCalendarDay />
            </WeekCalendarCell>
          </WeekCalendarRow>
        </WeekCalendarGridBody>
      </WeekCalendarGrid>
    </div>
  </div>
</template>
