<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import type { CalendarYearGridData } from '@hamur/ui-vue/calendar'
import { YearCalendar as YearCalendarPrimitive } from '@hamur/ui-vue/year-calendar'
import { yearCalendarGridClassName } from '../../styles/year-calendar.ts'
import { cn } from '../../styles/utils.ts'
import YearCalendarCell from './YearCalendarCell.vue'
import YearCalendarGridBody from './YearCalendarGridBody.vue'
import YearCalendarGridRow from './YearCalendarGridRow.vue'
import YearCalendarYear from './YearCalendarYear.vue'

// Without slot content it draws the page of years, styled, in rows of the Root's `columns`.
const rowsOf = (slot: unknown) => (slot as CalendarYearGridData).rows
const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <YearCalendarPrimitive.YearGrid
    v-slot="slotProps"
    data-slot="year-calendar-year-grid"
    :class="cn(yearCalendarGridClassName, props.class)"
  >
    <slot v-bind="slotProps">
      <YearCalendarGridBody>
        <YearCalendarGridRow v-for="(row, index) in rowsOf(slotProps)" :key="index">
          <YearCalendarCell v-for="entry in row" :key="entry.year" :year="entry.year">
            <YearCalendarYear />
          </YearCalendarCell>
        </YearCalendarGridRow>
      </YearCalendarGridBody>
    </slot>
  </YearCalendarPrimitive.YearGrid>
</template>
