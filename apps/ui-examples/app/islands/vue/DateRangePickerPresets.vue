<script setup lang="ts">
import type { DateString } from '@hamur/ui-core'
import { ref } from 'vue'
import { Calendar } from '@hamur/ui-vue/calendar'
import { DateRangePicker } from '@hamur/ui-vue/date-range-picker'
import { Field } from '@hamur/ui-vue/field'

// Presets are functions of `today`, which the picker passes in: no clock read in render.
const parse = (date: DateString) => new Date(`${date}T00:00:00Z`)
const iso = (date: Date) => date.toISOString().slice(0, 10) as DateString
function nextSevenDays(today: DateString) {
  const end = parse(today)
  end.setUTCDate(end.getUTCDate() + 6)
  return { start: today, end: iso(end) }
}
function thisMonth(today: DateString) {
  const date = parse(today)
  const year = date.getUTCFullYear()
  const month = date.getUTCMonth()
  return {
    start: iso(new Date(Date.UTC(year, month, 1))),
    end: iso(new Date(Date.UTC(year, month + 1, 0))),
  }
}
const period = ref<{ start: string; end: string } | null>(null)
</script>

<template>
  <div class="stack">
    <Field.Root class="field">
      <Field.Label>Report period</Field.Label>
      <DateRangePicker.Root
        locale="en-US"
        today="2026-11-07"
        @value-change="(next: { start: string; end: string } | null) => (period = next)"
      >
        <DateRangePicker.Control class="date-field date-picker-control">
          <DateRangePicker.Input type="start" class="date-field-input date-range-picker-input" />
          <DateRangePicker.Separator class="date-range-picker-separator"
            >–</DateRangePicker.Separator
          >
          <DateRangePicker.Input type="end" class="date-field-input date-range-picker-input" />
          <DateRangePicker.Trigger class="date-picker-trigger">
            <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
              <path d="M2.5 3.5h11v10h-11zM2.5 6.5h11M5.5 1.5v3M10.5 1.5v3" />
            </svg>
          </DateRangePicker.Trigger>
        </DateRangePicker.Control>
        <DateRangePicker.Portal>
          <DateRangePicker.Positioner :side-offset="8">
            <DateRangePicker.Popup class="popover date-picker-popup date-picker-with-presets">
              <div role="group" aria-label="Presets" class="date-picker-presets">
                <DateRangePicker.Preset class="date-picker-preset" :value="nextSevenDays"
                  >Next 7 days</DateRangePicker.Preset
                >
                <DateRangePicker.Preset class="date-picker-preset" :value="thisMonth"
                  >This month</DateRangePicker.Preset
                >
              </div>
              <DateRangePicker.Calendar class="calendar">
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
              </DateRangePicker.Calendar>
            </DateRangePicker.Popup>
          </DateRangePicker.Positioner>
        </DateRangePicker.Portal>
      </DateRangePicker.Root>
    </Field.Root>
    <p class="muted">Period: {{ period ? `${period.start} to ${period.end}` : 'none' }}</p>
  </div>
</template>
