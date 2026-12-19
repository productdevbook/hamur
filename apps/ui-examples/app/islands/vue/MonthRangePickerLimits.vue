<script setup lang="ts">
import { ref } from 'vue'
import { Field } from '@hamur/ui-vue/field'
import { MonthRangeCalendar } from '@hamur/ui-vue/month-range-calendar'
import { MonthRangePicker } from '@hamur/ui-vue/month-range-picker'
import { play } from './_play'

const period = ref<{ start: string; end: string } | null>(null)
</script>

<template>
  <div class="stack">
    <Field.Root name="window" class="field">
      <Field.Label>Planning window</Field.Label>
      <MonthRangePicker.Root
        locale="en-US"
        today="2026-11-07"
        min="2026-02"
        max="2026-10"
        @value-change="(next: { start: string; end: string } | null) => (period = next)"
        v-bind="play('Root')"
      >
        <MonthRangePicker.Control class="date-field date-picker-control" v-bind="play('Control')">
          <MonthRangePicker.Input
            type="start"
            class="date-field-input date-range-picker-input"
            v-bind="play('Input')"
          />
          <MonthRangePicker.Separator class="date-range-picker-separator" v-bind="play('Separator')"
            >–</MonthRangePicker.Separator
          >
          <MonthRangePicker.Input
            type="end"
            class="date-field-input date-range-picker-input"
            v-bind="play('Input')"
          />
          <MonthRangePicker.Clear class="date-field-clear" v-bind="play('Clear')"
            >×</MonthRangePicker.Clear
          >
          <MonthRangePicker.Trigger class="date-picker-trigger" v-bind="play('Trigger')">
            <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
              <path d="M2.5 3.5h11v10h-11zM2.5 6.5h11M5.5 1.5v3M10.5 1.5v3" />
            </svg>
          </MonthRangePicker.Trigger>
        </MonthRangePicker.Control>
        <MonthRangePicker.Portal v-bind="play('Portal')">
          <MonthRangePicker.Positioner :side-offset="8" v-bind="play('Positioner')">
            <MonthRangePicker.Popup class="popover date-picker-popup" v-bind="play('Popup')">
              <MonthRangePicker.Calendar class="calendar" v-bind="play('Calendar')">
                <div class="calendar-header">
                  <MonthRangeCalendar.PrevButton class="calendar-nav"
                    >‹</MonthRangeCalendar.PrevButton
                  >
                  <MonthRangeCalendar.Heading class="calendar-heading" />
                  <MonthRangeCalendar.NextButton class="calendar-nav"
                    >›</MonthRangeCalendar.NextButton
                  >
                </div>
                <MonthRangeCalendar.MonthGrid class="calendar-grid" v-slot="{ rows }">
                  <MonthRangeCalendar.GridBody>
                    <MonthRangeCalendar.GridRow v-for="(row, index) in rows" :key="index">
                      <MonthRangeCalendar.Cell
                        v-for="cell in row"
                        :key="cell.month"
                        :month="cell.month"
                        class="calendar-cell calendar-period-cell"
                      >
                        <MonthRangeCalendar.Month class="calendar-period" />
                      </MonthRangeCalendar.Cell>
                    </MonthRangeCalendar.GridRow>
                  </MonthRangeCalendar.GridBody>
                </MonthRangeCalendar.MonthGrid>
              </MonthRangePicker.Calendar>
            </MonthRangePicker.Popup>
          </MonthRangePicker.Positioner>
        </MonthRangePicker.Portal>
      </MonthRangePicker.Root>
    </Field.Root>
    <p class="muted">Window: {{ period ? `${period.start} to ${period.end}` : 'none' }}</p>
  </div>
</template>
