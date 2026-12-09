<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import type { CalendarYearGridData } from '@hamur/ui-vue/calendar'
import { Calendar as CalendarPrimitive } from '@hamur/ui-vue/calendar'
import {
  calendarGridClassName,
  calendarPeriodCellClassName,
  calendarPeriodRowClassName,
} from '../../styles/calendar.ts'
import { cn } from '../../styles/utils.ts'
import CalendarYear from './CalendarYear.vue'

// Without slot content it draws the page of years, styled, in rows of the Root's `columns`.
const rowsOf = (slot: unknown) => (slot as CalendarYearGridData).rows
const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <CalendarPrimitive.YearGrid
    v-slot="slotProps"
    data-slot="calendar-year-grid"
    :class="cn(calendarGridClassName, props.class)"
  >
    <slot v-bind="slotProps">
      <CalendarPrimitive.GridBody>
        <CalendarPrimitive.GridRow
          v-for="(row, index) in rowsOf(slotProps)"
          :key="index"
          :class="calendarPeriodRowClassName"
        >
          <CalendarPrimitive.Cell
            v-for="entry in row"
            :key="entry.year"
            :year="entry.year"
            data-slot="calendar-year-cell"
            :class="calendarPeriodCellClassName"
          >
            <CalendarYear />
          </CalendarPrimitive.Cell>
        </CalendarPrimitive.GridRow>
      </CalendarPrimitive.GridBody>
    </slot>
  </CalendarPrimitive.YearGrid>
</template>
