<script setup lang="ts">
import { ref } from 'vue'
import { RangeCalendar } from '@hamur/ui-vue/range-calendar'
import { play } from './_play'

const trip = ref({ start: '2026-11-26', end: '2026-12-03' })
</script>

<template>
  <div class="stack">
    <RangeCalendar.Root
      v-bind="play('Root')"
      class="calendar"
      aria-label="Trip"
      locale="en-US"
      today="2026-11-07"
      :visible-months="2"
      :default-value="{ start: '2026-11-26', end: '2026-12-03' }"
      @value-change="(next: { start: string; end: string }) => (trip = next)"
    >
      <div class="calendar-header">
        <RangeCalendar.PrevButton v-bind="play('PrevButton')" class="calendar-nav"
          >‹</RangeCalendar.PrevButton
        >
        <RangeCalendar.NextButton v-bind="play('NextButton')" class="calendar-nav"
          >›</RangeCalendar.NextButton
        >
      </div>
      <div class="calendar-months">
        <div v-for="offset in [0, 1]" :key="offset" class="calendar-month">
          <RangeCalendar.Heading
            v-bind="play('Heading')"
            :offset="offset"
            class="calendar-heading"
          />
          <RangeCalendar.Grid
            v-bind="play('Grid')"
            class="calendar-grid"
            :offset="offset"
            v-slot="{ weekdays, weeks }"
          >
            <RangeCalendar.GridHeader v-bind="play('GridHeader')">
              <RangeCalendar.GridRow v-bind="play('GridRow')">
                <RangeCalendar.HeaderCell
                  v-bind="play('HeaderCell')"
                  v-for="weekday in weekdays"
                  :key="weekday.index"
                  :weekday="weekday.index"
                  class="calendar-weekday"
                />
              </RangeCalendar.GridRow>
            </RangeCalendar.GridHeader>
            <RangeCalendar.GridBody v-bind="play('GridBody')">
              <RangeCalendar.GridRow
                v-bind="play('GridRow')"
                v-for="(week, index) in weeks"
                :key="index"
              >
                <RangeCalendar.Cell
                  v-bind="play('Cell')"
                  v-for="day in week"
                  :key="day.date"
                  :date="day.date"
                  class="calendar-cell"
                >
                  <RangeCalendar.Day v-bind="play('Day')" class="calendar-day" />
                </RangeCalendar.Cell>
              </RangeCalendar.GridRow>
            </RangeCalendar.GridBody>
          </RangeCalendar.Grid>
        </div>
      </div>
    </RangeCalendar.Root>
    <p class="muted">Trip: {{ trip.start }} to {{ trip.end }}</p>
  </div>
</template>
