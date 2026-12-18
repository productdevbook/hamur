<script setup lang="ts">
import { ref } from 'vue'
import { YearCalendar } from '@hamur/ui-vue/year-calendar'
import { play } from './_play'

const years = ref<string[]>(['2022', '2024'])
</script>

<template>
  <div class="stack">
    <YearCalendar.Root
      class="calendar"
      aria-label="Publication years"
      locale="en-US"
      today="2026-11-07"
      multiple
      :max-selected="3"
      :default-value="['2022', '2024']"
      @value-change="(next: string[]) => (years = next)"
      v-bind="play('Root')"
    >
      <div class="calendar-header">
        <YearCalendar.PrevButton v-bind="play('PrevButton')" class="calendar-nav"
          >‹</YearCalendar.PrevButton
        >
        <YearCalendar.Heading v-bind="play('Heading')" class="calendar-heading" />
        <YearCalendar.NextButton v-bind="play('NextButton')" class="calendar-nav"
          >›</YearCalendar.NextButton
        >
      </div>
      <YearCalendar.YearGrid v-bind="play('YearGrid')" class="calendar-grid" v-slot="{ rows }">
        <YearCalendar.GridBody v-bind="play('GridBody')">
          <YearCalendar.GridRow v-bind="play('GridRow')" v-for="(row, index) in rows" :key="index">
            <YearCalendar.Cell
              v-bind="play('Cell')"
              v-for="cell in row"
              :key="cell.year"
              :year="cell.year"
              class="calendar-cell calendar-period-cell"
            >
              <YearCalendar.Year v-bind="play('Year')" class="calendar-period" />
            </YearCalendar.Cell>
          </YearCalendar.GridRow>
        </YearCalendar.GridBody>
      </YearCalendar.YearGrid>
    </YearCalendar.Root>
    <p class="muted">Selected ({{ years.length }} of 3): {{ years.join(', ') || 'none' }}</p>
  </div>
</template>
