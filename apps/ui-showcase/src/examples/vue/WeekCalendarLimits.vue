<script setup lang="ts">
import { ref } from 'vue'
import { WeekCalendar } from '@hamur/ui-vue/week-calendar'

const isBooked = (week: { start: string }) => week.start === '2026-11-22'
const value = ref<string | null>(null)
</script>

<template>
  <div class="stack">
    <WeekCalendar.Root
      class="calendar"
      aria-label="Sprint"
      aria-describedby="week-calendar-limits-rule"
      locale="en-US"
      today="2026-11-11"
      min="2026-11-08"
      max="2026-12-13"
      :is-week-unavailable="isBooked"
      @value-change="(next: string | null) => (value = next)"
    >
      <div class="calendar-header">
        <WeekCalendar.PrevButton class="calendar-nav">‹</WeekCalendar.PrevButton>
        <WeekCalendar.Heading class="calendar-heading" />
        <WeekCalendar.NextButton class="calendar-nav">›</WeekCalendar.NextButton>
      </div>
      <WeekCalendar.Grid class="calendar-grid week-calendar-grid" v-slot="{ weekdays, weeks }">
        <WeekCalendar.GridHeader>
          <WeekCalendar.GridRow>
            <WeekCalendar.WeekNumberHeaderCell class="calendar-weekday"
              >Wk</WeekCalendar.WeekNumberHeaderCell
            >
            <WeekCalendar.HeaderCell
              v-for="weekday in weekdays"
              :key="weekday.index"
              :weekday="weekday.index"
              class="calendar-weekday"
            />
          </WeekCalendar.GridRow>
        </WeekCalendar.GridHeader>
        <WeekCalendar.GridBody>
          <WeekCalendar.Row
            v-for="entry in weeks"
            :key="entry.week.start"
            :value="entry.week.start"
            class="week-calendar-row"
          >
            <WeekCalendar.WeekNumber class="week-calendar-number" />
            <WeekCalendar.Cell
              v-for="day in entry.days"
              :key="day.date"
              :date="day.date"
              class="week-calendar-cell"
            >
              <WeekCalendar.Day class="calendar-day" />
            </WeekCalendar.Cell>
          </WeekCalendar.Row>
        </WeekCalendar.GridBody>
      </WeekCalendar.Grid>
    </WeekCalendar.Root>
    <p id="week-calendar-limits-rule" class="muted">
      Weeks from November 8 to December 13. The week of November 22 is booked.
    </p>
    <p class="muted">Sprint: {{ value ?? 'none' }}</p>
  </div>
</template>
