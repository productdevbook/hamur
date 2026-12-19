<script setup lang="ts">
import { Field } from '@hamur/ui-vue/field'
import { YearCalendar } from '@hamur/ui-vue/year-calendar'
import { YearPicker } from '@hamur/ui-vue/year-picker'
import { play } from './_play'
</script>

<template>
  <Field.Root name="graduation" class="field">
    <Field.Label>Graduation year</Field.Label>
    <YearPicker.Root
      locale="en-US"
      today="2026-11-07"
      :years-per-page="6"
      :columns="3"
      v-bind="play('Root')"
    >
      <YearPicker.Control class="date-field date-picker-control" v-bind="play('Control')">
        <YearPicker.Input class="date-field-input" v-slot="{ segments }" v-bind="play('Input')">
          <YearPicker.Segment
            v-for="segment in segments"
            :key="segment.index"
            :segment="segment"
            class="date-field-segment"
            v-bind="play('Segment')"
          />
        </YearPicker.Input>
        <YearPicker.Clear class="date-field-clear" v-bind="play('Clear')">×</YearPicker.Clear>
        <YearPicker.Trigger class="date-picker-trigger" v-bind="play('Trigger')">
          <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
            <path d="M2.5 3.5h11v10h-11zM2.5 6.5h11M5.5 1.5v3M10.5 1.5v3" />
          </svg>
        </YearPicker.Trigger>
      </YearPicker.Control>
      <YearPicker.Portal v-bind="play('Portal')">
        <YearPicker.Positioner :side-offset="8" v-bind="play('Positioner')">
          <YearPicker.Popup class="popover date-picker-popup" v-bind="play('Popup')">
            <YearPicker.Calendar class="calendar" v-bind="play('Calendar')">
              <div class="calendar-header">
                <YearCalendar.PrevButton class="calendar-nav">‹</YearCalendar.PrevButton>
                <YearCalendar.Heading class="calendar-heading" />
                <YearCalendar.NextButton class="calendar-nav">›</YearCalendar.NextButton>
              </div>
              <YearCalendar.YearGrid class="calendar-grid" v-slot="{ rows }">
                <YearCalendar.GridBody>
                  <YearCalendar.GridRow v-for="(row, index) in rows" :key="index">
                    <YearCalendar.Cell
                      v-for="cell in row"
                      :key="cell.year"
                      :year="cell.year"
                      class="calendar-cell calendar-period-cell"
                    >
                      <YearCalendar.Year class="calendar-period" />
                    </YearCalendar.Cell>
                  </YearCalendar.GridRow>
                </YearCalendar.GridBody>
              </YearCalendar.YearGrid>
            </YearPicker.Calendar>
            <YearPicker.Close class="button date-picker-close" v-bind="play('Close')"
              >Close</YearPicker.Close
            >
          </YearPicker.Popup>
        </YearPicker.Positioner>
      </YearPicker.Portal>
    </YearPicker.Root>
  </Field.Root>
</template>
