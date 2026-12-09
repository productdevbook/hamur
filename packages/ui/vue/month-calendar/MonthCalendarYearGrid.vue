<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import type { CalendarYearGridData } from '@hamur/ui-vue/calendar'
import { MonthCalendar as MonthCalendarPrimitive } from '@hamur/ui-vue/month-calendar'
import { monthCalendarGridClassName } from '../../styles/month-calendar.ts'
import { cn } from '../../styles/utils.ts'
import MonthCalendarCell from './MonthCalendarCell.vue'
import MonthCalendarGridBody from './MonthCalendarGridBody.vue'
import MonthCalendarGridRow from './MonthCalendarGridRow.vue'
import MonthCalendarYear from './MonthCalendarYear.vue'

// Without slot content it draws the page of years, styled, in rows of the Root's `columns`.
const rowsOf = (slot: unknown) => (slot as CalendarYearGridData).rows
const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <MonthCalendarPrimitive.YearGrid
    v-slot="slotProps"
    data-slot="month-calendar-year-grid"
    :class="cn(monthCalendarGridClassName, props.class)"
  >
    <slot v-bind="slotProps">
      <MonthCalendarGridBody>
        <MonthCalendarGridRow v-for="(row, index) in rowsOf(slotProps)" :key="index">
          <MonthCalendarCell v-for="entry in row" :key="entry.year" :year="entry.year">
            <MonthCalendarYear />
          </MonthCalendarCell>
        </MonthCalendarGridRow>
      </MonthCalendarGridBody>
    </slot>
  </MonthCalendarPrimitive.YearGrid>
</template>
