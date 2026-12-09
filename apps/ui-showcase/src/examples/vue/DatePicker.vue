<script setup lang="ts">
import { Calendar } from '@hamur/ui-vue/calendar'
import { DatePicker } from '@hamur/ui-vue/date-picker'
import { Field } from '@hamur/ui-vue/field'
import { play } from '../play'
</script>

<template>
  <Field.Root class="field">
    <Field.Label>Due date</Field.Label>
    <DatePicker.Root locale="en-US" today="2026-11-07" v-bind="play('Root')">
      <DatePicker.Control class="date-field date-picker-control" v-bind="play('Control')">
        <DatePicker.Input class="date-field-input" v-slot="{ segments }" v-bind="play('Input')">
          <DatePicker.Segment
            v-for="segment in segments"
            :key="segment.index"
            :segment="segment"
            class="date-field-segment"
            v-bind="play('Segment')"
          />
        </DatePicker.Input>
        <DatePicker.Clear class="date-field-clear" v-bind="play('Clear')">×</DatePicker.Clear>
        <DatePicker.Trigger class="date-picker-trigger" v-bind="play('Trigger')">
          <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
            <path d="M2.5 3.5h11v10h-11zM2.5 6.5h11M5.5 1.5v3M10.5 1.5v3" />
          </svg>
        </DatePicker.Trigger>
      </DatePicker.Control>
      <DatePicker.Portal v-bind="play('Portal')">
        <DatePicker.Positioner :side-offset="8" v-bind="play('Positioner')">
          <DatePicker.Popup class="popover date-picker-popup" v-bind="play('Popup')">
            <DatePicker.Calendar class="calendar" v-bind="play('Calendar')">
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
            <DatePicker.Close class="button date-picker-close" v-bind="play('Close')"
              >Close</DatePicker.Close
            >
          </DatePicker.Popup>
        </DatePicker.Positioner>
      </DatePicker.Portal>
    </DatePicker.Root>
  </Field.Root>
</template>
