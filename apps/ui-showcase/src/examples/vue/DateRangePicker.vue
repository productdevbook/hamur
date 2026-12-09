<script setup lang="ts">
import { ref } from 'vue'
import { Calendar } from '@hamur/ui-vue/calendar'
import { DateRangePicker } from '@hamur/ui-vue/date-range-picker'
import { Field } from '@hamur/ui-vue/field'
import { play } from '../play'

const stay = ref<{ start: string; end: string } | null>(null)
</script>

<template>
  <div class="stack">
    <Field.Root class="field">
      <Field.Label>Stay</Field.Label>
      <DateRangePicker.Root
        locale="en-US"
        today="2026-11-07"
        v-bind="play('Root')"
        @value-change="(next: { start: string; end: string } | null) => (stay = next)"
      >
        <DateRangePicker.Control class="date-field date-picker-control" v-bind="play('Control')">
          <DateRangePicker.Input
            type="start"
            class="date-field-input date-range-picker-input"
            v-bind="play('Input')"
          />
          <DateRangePicker.Separator class="date-range-picker-separator" v-bind="play('Separator')"
            >–</DateRangePicker.Separator
          >
          <DateRangePicker.Input
            v-bind="play('Input')"
            type="end"
            class="date-field-input date-range-picker-input"
          />
          <DateRangePicker.Clear class="date-field-clear" v-bind="play('Clear')"
            >×</DateRangePicker.Clear
          >
          <DateRangePicker.Trigger class="date-picker-trigger" v-bind="play('Trigger')">
            <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
              <path d="M2.5 3.5h11v10h-11zM2.5 6.5h11M5.5 1.5v3M10.5 1.5v3" />
            </svg>
          </DateRangePicker.Trigger>
        </DateRangePicker.Control>
        <DateRangePicker.Portal v-bind="play('Portal')">
          <DateRangePicker.Positioner :side-offset="8" v-bind="play('Positioner')">
            <DateRangePicker.Popup class="popover date-picker-popup" v-bind="play('Popup')">
              <DateRangePicker.Calendar class="calendar" v-bind="play('Calendar')">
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
              <DateRangePicker.Close class="button date-picker-close" v-bind="play('Close')"
                >Close</DateRangePicker.Close
              >
            </DateRangePicker.Popup>
          </DateRangePicker.Positioner>
        </DateRangePicker.Portal>
      </DateRangePicker.Root>
    </Field.Root>
    <p class="muted">Stay: {{ stay ? `${stay.start} to ${stay.end}` : 'none' }}</p>
  </div>
</template>
