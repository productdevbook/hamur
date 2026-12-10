<script setup lang="ts">
import { ref } from 'vue'
import { Calendar } from '@hamur/ui-vue/calendar'

const view = ref('day')
const value = ref<string | null>('2026-11-12')
</script>

<template>
  <div class="stack">
    <Calendar.Root
      class="calendar"
      aria-label="Start date"
      locale="en-US"
      today="2026-11-07"
      default-value="2026-11-12"
      @value-change="(next: string | null) => (value = next)"
      @view-change="(next: string) => (view = next)"
    >
      <div class="calendar-header">
        <Calendar.PrevButton class="calendar-nav">‹</Calendar.PrevButton>
        <div class="calendar-caption">
          <Calendar.Heading class="calendar-heading" />
          <Calendar.ViewTrigger class="calendar-view-trigger">
            <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true">
              <path d="M2.5 4.5 6 8l3.5-3.5" />
            </svg>
          </Calendar.ViewTrigger>
        </div>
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
      <Calendar.MonthGrid class="calendar-grid" v-slot="{ rows }">
        <Calendar.GridBody>
          <Calendar.GridRow v-for="(row, index) in rows" :key="index">
            <Calendar.Cell
              v-for="cell in row"
              :key="cell.month"
              :month="cell.month"
              class="calendar-cell calendar-period-cell"
            >
              <Calendar.Month class="calendar-period" />
            </Calendar.Cell>
          </Calendar.GridRow>
        </Calendar.GridBody>
      </Calendar.MonthGrid>
      <Calendar.YearGrid class="calendar-grid" v-slot="{ rows }">
        <Calendar.GridBody>
          <Calendar.GridRow v-for="(row, index) in rows" :key="index">
            <Calendar.Cell
              v-for="cell in row"
              :key="cell.year"
              :year="cell.year"
              class="calendar-cell calendar-period-cell"
            >
              <Calendar.Year class="calendar-period" />
            </Calendar.Cell>
          </Calendar.GridRow>
        </Calendar.GridBody>
      </Calendar.YearGrid>
    </Calendar.Root>
    <p class="muted">View: {{ view }}. Date: {{ value ?? 'none' }}</p>
  </div>
</template>
