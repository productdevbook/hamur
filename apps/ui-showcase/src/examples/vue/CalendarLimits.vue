<script setup lang="ts">
import { ref } from 'vue'
import { Calendar } from '@hamur/ui-vue/calendar'

// Saturday and Sunday are booked: they can hold focus but not be chosen.
function isWeekend(date: string) {
  const day = new Date(`${date}T00:00:00Z`).getUTCDay()
  return day === 0 || day === 6
}
const value = ref<string | null>(null)
</script>

<template>
  <div class="stack">
    <Calendar.Root
      class="calendar"
      aria-label="Appointment"
      aria-describedby="calendar-limits-rule"
      locale="en-US"
      today="2026-11-07"
      min="2026-11-03"
      max="2026-12-18"
      :is-date-unavailable="isWeekend"
      @value-change="(next: string | null) => (value = next)"
    >
      <div class="calendar-header">
        <Calendar.PrevButton class="calendar-nav">‹</Calendar.PrevButton>
        <Calendar.Heading class="calendar-heading" />
        <Calendar.NextButton class="calendar-nav">›</Calendar.NextButton>
      </div>
      <Calendar.Grid class="calendar-grid" v-slot="{ weekdays, weeks }">
        <Calendar.GridHeader>
          <Calendar.GridRow>
            <Calendar.HeaderCell
              v-for="weekday in weekdays"
              :key="weekday.index"
              :weekday="weekday.index"
              class="calendar-weekday"
            />
          </Calendar.GridRow>
        </Calendar.GridHeader>
        <Calendar.GridBody>
          <Calendar.GridRow v-for="(week, index) in weeks" :key="index">
            <Calendar.Cell
              v-for="day in week"
              :key="day.date"
              :date="day.date"
              class="calendar-cell"
            >
              <Calendar.Day class="calendar-day" />
            </Calendar.Cell>
          </Calendar.GridRow>
        </Calendar.GridBody>
      </Calendar.Grid>
    </Calendar.Root>
    <p id="calendar-limits-rule" class="muted">
      Weekdays from November 3 to December 18. Weekends are booked.
    </p>
    <p class="muted">Appointment: {{ value ?? 'none' }}</p>
  </div>
</template>
