<script setup lang="ts">
import { ref } from 'vue'
import { RangeCalendar } from '@hamur/ui-vue/range-calendar'
import { play } from './_play'

const stay = ref({ start: '2026-11-10', end: '2026-11-13' })
</script>

<template>
  <div class="stack">
    <RangeCalendar.Root
      v-bind="play('Root')"
      class="calendar"
      aria-label="Stay"
      locale="en-US"
      today="2026-11-07"
      :default-value="{ start: '2026-11-10', end: '2026-11-13' }"
      @value-change="(next: { start: string; end: string }) => (stay = next)"
    >
      <div class="calendar-header">
        <RangeCalendar.PrevButton v-bind="play('PrevButton')" class="calendar-nav"
          >‹</RangeCalendar.PrevButton
        >
        <RangeCalendar.Heading v-bind="play('Heading')" class="calendar-heading" />
        <RangeCalendar.NextButton v-bind="play('NextButton')" class="calendar-nav"
          >›</RangeCalendar.NextButton
        >
      </div>
      <RangeCalendar.Grid v-bind="play('Grid')" class="calendar-grid" v-slot="{ weekdays, weeks }">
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
    </RangeCalendar.Root>
    <p class="muted">Check-in {{ stay.start }}, check-out {{ stay.end }}</p>
  </div>
</template>
