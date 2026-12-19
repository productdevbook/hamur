<script setup lang="ts">
import { Field } from '@hamur/ui-vue/field'
import { MonthCalendar } from '@hamur/ui-vue/month-calendar'
import { MonthPicker } from '@hamur/ui-vue/month-picker'
import { play } from './_play'
</script>

<template>
  <Field.Root name="invoice" class="field">
    <Field.Label>Invoice month</Field.Label>
    <MonthPicker.Root
      locale="en-US"
      today="2026-11-07"
      min="2026-03"
      max="2027-02"
      v-bind="play('Root')"
    >
      <MonthPicker.Control class="date-field date-picker-control" v-bind="play('Control')">
        <MonthPicker.Input class="date-field-input" v-slot="{ segments }" v-bind="play('Input')">
          <MonthPicker.Segment
            v-for="segment in segments"
            :key="segment.index"
            :segment="segment"
            class="date-field-segment"
            v-bind="play('Segment')"
          />
        </MonthPicker.Input>
        <MonthPicker.Clear class="date-field-clear" v-bind="play('Clear')">×</MonthPicker.Clear>
        <MonthPicker.Trigger class="date-picker-trigger" v-bind="play('Trigger')">
          <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
            <path d="M2.5 3.5h11v10h-11zM2.5 6.5h11M5.5 1.5v3M10.5 1.5v3" />
          </svg>
        </MonthPicker.Trigger>
      </MonthPicker.Control>
      <MonthPicker.Portal v-bind="play('Portal')">
        <MonthPicker.Positioner :side-offset="8" v-bind="play('Positioner')">
          <MonthPicker.Popup class="popover date-picker-popup" v-bind="play('Popup')">
            <MonthPicker.Calendar class="calendar" v-bind="play('Calendar')">
              <div class="calendar-header">
                <MonthCalendar.PrevButton class="calendar-nav">‹</MonthCalendar.PrevButton>
                <div class="calendar-caption">
                  <MonthCalendar.Heading class="calendar-heading" />
                  <MonthCalendar.ViewTrigger class="calendar-view-trigger">
                    <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true">
                      <path d="M2.5 4.5 6 8l3.5-3.5" />
                    </svg>
                  </MonthCalendar.ViewTrigger>
                </div>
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
              <MonthCalendar.YearGrid class="calendar-grid" v-slot="{ rows }">
                <MonthCalendar.GridBody>
                  <MonthCalendar.GridRow v-for="(row, index) in rows" :key="index">
                    <MonthCalendar.Cell
                      v-for="cell in row"
                      :key="cell.year"
                      :year="cell.year"
                      class="calendar-cell calendar-period-cell"
                    >
                      <MonthCalendar.Year class="calendar-period" />
                    </MonthCalendar.Cell>
                  </MonthCalendar.GridRow>
                </MonthCalendar.GridBody>
              </MonthCalendar.YearGrid>
            </MonthPicker.Calendar>
            <MonthPicker.Close class="button date-picker-close" v-bind="play('Close')"
              >Close</MonthPicker.Close
            >
          </MonthPicker.Popup>
        </MonthPicker.Positioner>
      </MonthPicker.Portal>
    </MonthPicker.Root>
  </Field.Root>
</template>
