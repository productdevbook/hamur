<script setup lang="ts">
import { Field } from '@hamur/ui-vue/field'
import { MonthCalendar } from '@hamur/ui-vue/month-calendar'
import { play } from './_play'
</script>

<template>
  <Field.Root name="billing" class="field">
    <Field.Label>Billing month</Field.Label>
    <MonthCalendar.Root
      class="calendar"
      locale="en-US"
      today="2026-11-07"
      min="2026-01"
      max="2027-12"
      default-value="2026-11"
      v-bind="play('Root')"
    >
      <div class="calendar-header">
        <MonthCalendar.PrevButton class="calendar-nav" v-bind="play('PrevButton')"
          >‹</MonthCalendar.PrevButton
        >
        <div class="calendar-caption">
          <MonthCalendar.Heading class="calendar-heading" v-bind="play('Heading')" />
          <MonthCalendar.ViewTrigger class="calendar-view-trigger" v-bind="play('ViewTrigger')">
            <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true">
              <path d="M2.5 4.5 6 8l3.5-3.5" />
            </svg>
          </MonthCalendar.ViewTrigger>
        </div>
        <MonthCalendar.NextButton class="calendar-nav" v-bind="play('NextButton')"
          >›</MonthCalendar.NextButton
        >
      </div>
      <MonthCalendar.MonthGrid class="calendar-grid" v-slot="{ rows }" v-bind="play('MonthGrid')">
        <MonthCalendar.GridBody v-bind="play('GridBody')">
          <MonthCalendar.GridRow v-for="(row, index) in rows" :key="index" v-bind="play('GridRow')">
            <MonthCalendar.Cell
              v-for="cell in row"
              :key="cell.month"
              :month="cell.month"
              class="calendar-cell calendar-period-cell"
              v-bind="play('Cell')"
            >
              <MonthCalendar.Month class="calendar-period" v-bind="play('Month')" />
            </MonthCalendar.Cell>
          </MonthCalendar.GridRow>
        </MonthCalendar.GridBody>
      </MonthCalendar.MonthGrid>
      <MonthCalendar.YearGrid class="calendar-grid" v-slot="{ rows }" v-bind="play('YearGrid')">
        <MonthCalendar.GridBody v-bind="play('GridBody')">
          <MonthCalendar.GridRow v-bind="play('GridRow')" v-for="(row, index) in rows" :key="index">
            <MonthCalendar.Cell
              v-bind="play('Cell')"
              v-for="cell in row"
              :key="cell.year"
              :year="cell.year"
              class="calendar-cell calendar-period-cell"
            >
              <MonthCalendar.Year class="calendar-period" v-bind="play('Year')" />
            </MonthCalendar.Cell>
          </MonthCalendar.GridRow>
        </MonthCalendar.GridBody>
      </MonthCalendar.YearGrid>
    </MonthCalendar.Root>
  </Field.Root>
</template>
