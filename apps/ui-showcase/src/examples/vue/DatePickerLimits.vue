<script setup lang="ts">
import { Calendar } from '@hamur/ui-vue/calendar'
import { DatePicker } from '@hamur/ui-vue/date-picker'
import { Field } from '@hamur/ui-vue/field'

// Saturday and Sunday are booked: the calendar disables them and a typed one is invalid.
function isWeekend(date: string) {
  const day = new Date(`${date}T00:00:00Z`).getUTCDay()
  return day === 0 || day === 6
}
</script>

<template>
  <Field.Root class="field" validation-mode="onChange">
    <Field.Label>Appointment</Field.Label>
    <DatePicker.Root
      locale="en-US"
      today="2026-11-07"
      min="2026-11-03"
      max="2026-12-18"
      :is-date-unavailable="isWeekend"
    >
      <DatePicker.Control class="date-field date-picker-control">
        <DatePicker.Input class="date-field-input" />
        <DatePicker.Trigger class="date-picker-trigger">
          <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
            <path d="M2.5 3.5h11v10h-11zM2.5 6.5h11M5.5 1.5v3M10.5 1.5v3" />
          </svg>
        </DatePicker.Trigger>
      </DatePicker.Control>
      <DatePicker.Portal>
        <DatePicker.Positioner :side-offset="8">
          <DatePicker.Popup class="popover date-picker-popup">
            <DatePicker.Calendar class="calendar">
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
            </DatePicker.Calendar>
          </DatePicker.Popup>
        </DatePicker.Positioner>
      </DatePicker.Portal>
    </DatePicker.Root>
    <Field.Description class="muted"
      >Weekdays from November 3 to December 18, 2026. Weekends are booked.</Field.Description
    >
    <Field.Error class="error" match="rangeUnderflow"
      >The first free day is November 3.</Field.Error
    >
    <Field.Error class="error" match="rangeOverflow">The last free day is December 18.</Field.Error>
  </Field.Root>
</template>
