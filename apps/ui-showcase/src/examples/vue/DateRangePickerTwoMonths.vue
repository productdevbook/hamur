<script setup lang="ts">
import { ref } from 'vue'
import { Calendar } from '@hamur/ui-vue/calendar'
import { DateRangePicker } from '@hamur/ui-vue/date-range-picker'
import { Field } from '@hamur/ui-vue/field'

const trip = ref<{ start: string; end: string } | null>(null)
</script>

<template>
  <div class="stack">
    <Field.Root class="field">
      <Field.Label>Trip</Field.Label>
      <DateRangePicker.Root
        locale="en-US"
        today="2026-11-07"
        :visible-months="2"
        @value-change="(next: { start: string; end: string } | null) => (trip = next)"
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
          <DateRangePicker.Positioner :side-offset="8" :collision-padding="{ top: 72, right: 8, bottom: 8, left: 8 }">
            <DateRangePicker.Popup class="popover date-picker-popup">
              <DateRangePicker.Calendar class="calendar">
                <div class="calendar-header">
                  <Calendar.PrevButton class="calendar-nav">‹</Calendar.PrevButton>
                  <Calendar.NextButton class="calendar-nav">›</Calendar.NextButton>
                </div>
                <div class="calendar-months">
                  <div v-for="offset in [0, 1]" :key="offset" class="calendar-month">
                    <Calendar.Heading :offset="offset" class="calendar-heading" />
                    <Calendar.Grid
                      :offset="offset"
                      class="calendar-grid"
                      v-slot="{ weekdays, weeks }"
                    >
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
                  </div>
                </div>
              </DateRangePicker.Calendar>
            </DateRangePicker.Popup>
          </DateRangePicker.Positioner>
        </DateRangePicker.Portal>
      </DateRangePicker.Root>
    </Field.Root>
    <p class="muted">Trip: {{ trip ? `${trip.start} to ${trip.end}` : 'none' }}</p>
  </div>
</template>
