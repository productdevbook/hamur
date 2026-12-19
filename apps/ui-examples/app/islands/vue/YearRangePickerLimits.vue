<script setup lang="ts">
import { ref } from 'vue'
import { Field } from '@hamur/ui-vue/field'
import { YearRangeCalendar } from '@hamur/ui-vue/year-range-calendar'
import { YearRangePicker } from '@hamur/ui-vue/year-range-picker'
import { play } from './_play'

const years = ref<{ start: string; end: string } | null>(null)
</script>

<template>
  <div class="stack">
    <Field.Root name="fiscal" class="field">
      <Field.Label>Fiscal years</Field.Label>
      <YearRangePicker.Root
        locale="en-US"
        today="2026-11-07"
        min="2012"
        max="2020"
        @value-change="(next: { start: string; end: string } | null) => (years = next)"
        v-bind="play('Root')"
      >
        <YearRangePicker.Control class="date-field date-picker-control" v-bind="play('Control')">
          <YearRangePicker.Input
            type="start"
            class="date-field-input date-range-picker-input"
            v-bind="play('Input')"
          />
          <YearRangePicker.Separator class="date-range-picker-separator" v-bind="play('Separator')"
            >–</YearRangePicker.Separator
          >
          <YearRangePicker.Input
            type="end"
            class="date-field-input date-range-picker-input"
            v-bind="play('Input')"
          />
          <YearRangePicker.Clear class="date-field-clear" v-bind="play('Clear')"
            >×</YearRangePicker.Clear
          >
          <YearRangePicker.Trigger class="date-picker-trigger" v-bind="play('Trigger')">
            <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
              <path d="M2.5 3.5h11v10h-11zM2.5 6.5h11M5.5 1.5v3M10.5 1.5v3" />
            </svg>
          </YearRangePicker.Trigger>
        </YearRangePicker.Control>
        <YearRangePicker.Portal v-bind="play('Portal')">
          <YearRangePicker.Positioner :side-offset="8" v-bind="play('Positioner')">
            <YearRangePicker.Popup class="popover date-picker-popup" v-bind="play('Popup')">
              <YearRangePicker.Calendar class="calendar" v-bind="play('Calendar')">
                <div class="calendar-header">
                  <YearRangeCalendar.PrevButton class="calendar-nav"
                    >‹</YearRangeCalendar.PrevButton
                  >
                  <YearRangeCalendar.Heading class="calendar-heading" />
                  <YearRangeCalendar.NextButton class="calendar-nav"
                    >›</YearRangeCalendar.NextButton
                  >
                </div>
                <YearRangeCalendar.YearGrid class="calendar-grid" v-slot="{ rows }">
                  <YearRangeCalendar.GridBody>
                    <YearRangeCalendar.GridRow v-for="(row, index) in rows" :key="index">
                      <YearRangeCalendar.Cell
                        v-for="cell in row"
                        :key="cell.year"
                        :year="cell.year"
                        class="calendar-cell calendar-period-cell"
                      >
                        <YearRangeCalendar.Year class="calendar-period" />
                      </YearRangeCalendar.Cell>
                    </YearRangeCalendar.GridRow>
                  </YearRangeCalendar.GridBody>
                </YearRangeCalendar.YearGrid>
              </YearRangePicker.Calendar>
              <YearRangePicker.Close class="button date-picker-close" v-bind="play('Close')"
                >Close</YearRangePicker.Close
              >
            </YearRangePicker.Popup>
          </YearRangePicker.Positioner>
        </YearRangePicker.Portal>
      </YearRangePicker.Root>
    </Field.Root>
    <p class="muted">Fiscal years: {{ years ? `${years.start} to ${years.end}` : 'none' }}</p>
  </div>
</template>
