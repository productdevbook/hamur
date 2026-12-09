<script setup lang="ts">
import { ref } from 'vue'
import { Calendar } from '@hamur/ui-vue/calendar'

const month = ref('2026-11')
const reason = ref('none')
function onVisibleMonthChange(next: string, details: { reason: string }) {
  month.value = next
  reason.value = details.reason
}
</script>

<template>
  <div class="stack">
    <div class="button-row">
      <button class="button" type="button" @click="month = '2026-11'">This month</button>
      <button class="button" type="button" @click="month = '2027-03'">March 2027</button>
    </div>
    <Calendar.Root
      class="calendar"
      aria-label="Date"
      locale="en-US"
      today="2026-11-07"
      :visible-month="month"
      @visible-month-change="onVisibleMonthChange"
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
    <p class="muted">Month: {{ month }}. Last reason: {{ reason }}</p>
  </div>
</template>
