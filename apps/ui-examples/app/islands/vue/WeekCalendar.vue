<script setup lang="ts">
import { Field } from '@hamur/ui-vue/field'
import { WeekCalendar } from '@hamur/ui-vue/week-calendar'
import { play } from './_play'
</script>

<template>
  <Field.Root class="field">
    <Field.Label class="calendar-label">Reporting week</Field.Label>
    <WeekCalendar.Root
      class="calendar"
      locale="en-US"
      today="2026-11-11"
      default-value="2026-11-11"
      v-bind="play('Root')"
    >
      <div class="calendar-header">
        <WeekCalendar.PrevButton class="calendar-nav" v-bind="play('PrevButton')"
          >‹</WeekCalendar.PrevButton
        >
        <WeekCalendar.Heading class="calendar-heading" v-bind="play('Heading')" />
        <WeekCalendar.NextButton class="calendar-nav" v-bind="play('NextButton')"
          >›</WeekCalendar.NextButton
        >
      </div>
      <WeekCalendar.Grid
        class="calendar-grid week-calendar-grid"
        v-slot="{ weekdays, weeks }"
        v-bind="play('Grid')"
      >
        <WeekCalendar.GridHeader v-bind="play('GridHeader')">
          <WeekCalendar.GridRow v-bind="play('GridRow')">
            <WeekCalendar.WeekNumberHeaderCell
              class="calendar-weekday"
              v-bind="play('WeekNumberHeaderCell')"
              >Wk</WeekCalendar.WeekNumberHeaderCell
            >
            <WeekCalendar.HeaderCell
              v-for="weekday in weekdays"
              :key="weekday.index"
              :weekday="weekday.index"
              class="calendar-weekday"
              v-bind="play('HeaderCell')"
            />
          </WeekCalendar.GridRow>
        </WeekCalendar.GridHeader>
        <WeekCalendar.GridBody v-bind="play('GridBody')">
          <WeekCalendar.Row
            v-for="entry in weeks"
            :key="entry.week.start"
            :value="entry.week.start"
            class="week-calendar-row"
            v-bind="play('Row')"
          >
            <WeekCalendar.WeekNumber class="week-calendar-number" v-bind="play('WeekNumber')" />
            <WeekCalendar.Cell
              v-for="day in entry.days"
              :key="day.date"
              :date="day.date"
              class="week-calendar-cell"
              v-bind="play('Cell')"
            >
              <WeekCalendar.Day class="calendar-day" v-bind="play('Day')" />
            </WeekCalendar.Cell>
          </WeekCalendar.Row>
        </WeekCalendar.GridBody>
      </WeekCalendar.Grid>
    </WeekCalendar.Root>
  </Field.Root>
</template>
