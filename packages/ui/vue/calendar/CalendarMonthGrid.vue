<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import type { CalendarMonthGridData } from '@hamur/ui-vue/calendar'
import { Calendar as CalendarPrimitive } from '@hamur/ui-vue/calendar'
import {
  calendarGridClassName,
  calendarPeriodCellClassName,
  calendarPeriodRowClassName,
} from '../../styles/calendar.ts'
import { cn } from '../../styles/utils.ts'
import CalendarMonth from './CalendarMonth.vue'

// Without slot content it draws every month of the year, styled, in rows of the Root's `columns`.
const rowsOf = (slot: unknown) => (slot as CalendarMonthGridData).rows
const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <CalendarPrimitive.MonthGrid
    v-slot="slotProps"
    data-slot="calendar-month-grid"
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
            :key="entry.month"
            :month="entry.month"
            data-slot="calendar-month-cell"
            :class="calendarPeriodCellClassName"
          >
            <CalendarMonth />
          </CalendarPrimitive.Cell>
        </CalendarPrimitive.GridRow>
      </CalendarPrimitive.GridBody>
    </slot>
  </CalendarPrimitive.MonthGrid>
</template>
