<script setup lang="ts">
import { Field } from '@hamur/ui-vue/field'
import { YearCalendar } from '@hamur/ui-vue/year-calendar'
import { play } from '../play'
</script>

<template>
  <Field.Root name="graduation" class="field">
    <Field.Label>Graduation year</Field.Label>
    <YearCalendar.Root
      class="calendar"
      locale="en-US"
      today="2026-11-07"
      max="2026"
      v-bind="play('Root')"
    >
      <div class="calendar-header">
        <YearCalendar.PrevButton class="calendar-nav" v-bind="play('PrevButton')"
          >‹</YearCalendar.PrevButton
        >
        <YearCalendar.Heading class="calendar-heading" v-bind="play('Heading')" />
        <YearCalendar.NextButton class="calendar-nav" v-bind="play('NextButton')"
          >›</YearCalendar.NextButton
        >
      </div>
      <YearCalendar.YearGrid class="calendar-grid" v-slot="{ rows }" v-bind="play('YearGrid')">
        <YearCalendar.GridBody v-bind="play('GridBody')">
          <YearCalendar.GridRow v-for="(row, index) in rows" :key="index" v-bind="play('GridRow')">
            <YearCalendar.Cell
              v-for="cell in row"
              :key="cell.year"
              :year="cell.year"
              class="calendar-cell calendar-period-cell"
              v-bind="play('Cell')"
            >
              <YearCalendar.Year class="calendar-period" v-bind="play('Year')" />
            </YearCalendar.Cell>
          </YearCalendar.GridRow>
        </YearCalendar.GridBody>
      </YearCalendar.YearGrid>
    </YearCalendar.Root>
  </Field.Root>
</template>
