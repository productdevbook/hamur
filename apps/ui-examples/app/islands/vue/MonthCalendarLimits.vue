<script setup lang="ts">
import { ref } from 'vue'
import { MonthCalendar } from '@hamur/ui-vue/month-calendar'

const isSummerBreak = (month: string) => month.endsWith('-07') || month.endsWith('-08')
const value = ref<string | null>(null)
</script>

<template>
  <div class="stack">
    <MonthCalendar.Root
      class="calendar"
      aria-label="Course start"
      aria-describedby="month-calendar-limits-rule"
      locale="en-US"
      today="2026-11-07"
      min="2026-11"
      max="2027-10"
      :is-month-unavailable="isSummerBreak"
      @value-change="(next: string | null) => (value = next)"
    >
      <div class="calendar-header">
        <MonthCalendar.PrevButton class="calendar-nav">‹</MonthCalendar.PrevButton>
        <MonthCalendar.Heading class="calendar-heading" />
        <MonthCalendar.NextButton class="calendar-nav">›</MonthCalendar.NextButton>
      </div>
      <MonthCalendar.MonthGrid class="calendar-grid" v-slot="{ rows }">
        <MonthCalendar.GridBody>
          <MonthCalendar.GridRow v-for="(row, index) in rows" :key="index">
            <MonthCalendar.Cell
              v-for="cell in row"
              :key="cell.month"
              :month="cell.month"
              class="calendar-cell calendar-period-cell"
            >
              <MonthCalendar.Month class="calendar-period" />
            </MonthCalendar.Cell>
          </MonthCalendar.GridRow>
        </MonthCalendar.GridBody>
      </MonthCalendar.MonthGrid>
    </MonthCalendar.Root>
    <p id="month-calendar-limits-rule" class="muted">
      From November 2026 to October 2027. No course starts in July or August.
    </p>
    <p class="muted">Start: {{ value ?? 'none' }}</p>
  </div>
</template>
