<script setup lang="ts">
import { ref } from 'vue'
import { RangeCalendar } from '@hamur/ui-vue/range-calendar'
import { play } from './_play'

const booked = ['2026-11-17', '2026-11-18']

function isBlocked(date: string, anchor: string | null) {
  if (booked.includes(date)) return true
  if (anchor === null) return false
  const [from, to] = anchor < date ? [anchor, date] : [date, anchor]
  return booked.some((night) => night > from && night < to)
}

const stay = ref<{ start: string; end: string } | null>(null)
</script>

<template>
  <div class="stack">
    <RangeCalendar.Root
      v-bind="play('Root')"
      class="calendar"
      aria-label="Stay"
      aria-describedby="range-calendar-unavailable-rule"
      locale="en-US"
      today="2026-11-07"
      :is-date-unavailable="isBlocked"
      @value-change="(next: { start: string; end: string }) => (stay = next)"
    >
      <div class="calendar-header">
        <RangeCalendar.PrevButton v-bind="play('PrevButton')" class="calendar-nav"
          >‹</RangeCalendar.PrevButton
        >
        <RangeCalendar.Heading v-bind="play('Heading')" class="calendar-heading" />
        <RangeCalendar.NextButton v-bind="play('NextButton')" class="calendar-nav"
          >›</RangeCalendar.NextButton
        >
      </div>
      <RangeCalendar.Grid v-bind="play('Grid')" class="calendar-grid" v-slot="{ weekdays, weeks }">
        <RangeCalendar.GridHeader v-bind="play('GridHeader')">
          <RangeCalendar.GridRow v-bind="play('GridRow')">
            <RangeCalendar.HeaderCell
              v-bind="play('HeaderCell')"
              v-for="weekday in weekdays"
              :key="weekday.index"
              :weekday="weekday.index"
              class="calendar-weekday"
            />
          </RangeCalendar.GridRow>
        </RangeCalendar.GridHeader>
        <RangeCalendar.GridBody v-bind="play('GridBody')">
          <RangeCalendar.GridRow
            v-bind="play('GridRow')"
            v-for="(week, index) in weeks"
            :key="index"
          >
            <RangeCalendar.Cell
              v-bind="play('Cell')"
              v-for="day in week"
              :key="day.date"
              :date="day.date"
              class="calendar-cell"
            >
              <RangeCalendar.Day v-bind="play('Day')" class="calendar-day" />
            </RangeCalendar.Cell>
          </RangeCalendar.GridRow>
        </RangeCalendar.GridBody>
      </RangeCalendar.Grid>
    </RangeCalendar.Root>
    <p id="range-calendar-unavailable-rule" class="muted">
      November 17 and 18 are booked. A stay cannot cross them.
    </p>
    <p class="muted">Stay: {{ stay ? `${stay.start} to ${stay.end}` : 'none' }}</p>
  </div>
</template>
