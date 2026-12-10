<script setup lang="ts">
import { Field } from '@hamur/ui-vue/field'
import { WeekCalendar } from '@hamur/ui-vue/week-calendar'
import { WeekPicker } from '@hamur/ui-vue/week-picker'
import { play } from './_play'
</script>

<template>
  <Field.Root class="field">
    <Field.Label>Reporting week</Field.Label>
    <WeekPicker.Root locale="en-US" today="2026-11-11" v-bind="play('Root')">
      <WeekPicker.Trigger class="week-picker-trigger" v-bind="play('Trigger')">
        <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
          <path d="M2.5 3.5h11v10h-11zM2.5 6.5h11M5.5 1.5v3M10.5 1.5v3" />
        </svg>
        <WeekPicker.Value class="week-picker-value" v-bind="play('Value')" />
      </WeekPicker.Trigger>
      <WeekPicker.Portal v-bind="play('Portal')">
        <WeekPicker.Positioner :side-offset="8" v-bind="play('Positioner')">
          <WeekPicker.Popup class="popover date-picker-popup" v-bind="play('Popup')">
            <WeekPicker.Calendar class="calendar" v-bind="play('Calendar')">
              <div class="calendar-header">
                <WeekCalendar.PrevButton class="calendar-nav">‹</WeekCalendar.PrevButton>
                <WeekCalendar.Heading class="calendar-heading" />
                <WeekCalendar.NextButton class="calendar-nav">›</WeekCalendar.NextButton>
              </div>
              <WeekCalendar.Grid
                class="calendar-grid week-calendar-grid"
                v-slot="{ weekdays, weeks }"
              >
                <WeekCalendar.GridHeader>
                  <WeekCalendar.GridRow>
                    <WeekCalendar.WeekNumberHeaderCell class="calendar-weekday"
                      >Wk</WeekCalendar.WeekNumberHeaderCell
                    >
                    <WeekCalendar.HeaderCell
                      v-for="weekday in weekdays"
                      :key="weekday.index"
                      :weekday="weekday.index"
                      class="calendar-weekday"
                    />
                  </WeekCalendar.GridRow>
                </WeekCalendar.GridHeader>
                <WeekCalendar.GridBody>
                  <WeekCalendar.Row
                    v-for="entry in weeks"
                    :key="entry.week.start"
                    :value="entry.week.start"
                    class="week-calendar-row"
                  >
                    <WeekCalendar.WeekNumber class="week-calendar-number" />
                    <WeekCalendar.Cell
                      v-for="day in entry.days"
                      :key="day.date"
                      :date="day.date"
                      class="week-calendar-cell"
                    >
                      <WeekCalendar.Day class="calendar-day" />
                    </WeekCalendar.Cell>
                  </WeekCalendar.Row>
                </WeekCalendar.GridBody>
              </WeekCalendar.Grid>
            </WeekPicker.Calendar>
            <WeekPicker.Close class="button date-picker-close" v-bind="play('Close')"
              >Close</WeekPicker.Close
            >
          </WeekPicker.Popup>
        </WeekPicker.Positioner>
      </WeekPicker.Portal>
    </WeekPicker.Root>
  </Field.Root>
</template>
