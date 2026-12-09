<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { YearCalendar as YearCalendarPrimitive } from '@hamur/ui-vue/year-calendar'
import { yearCalendarCellClassName } from '../../styles/year-calendar.ts'
import { cn } from '../../styles/utils.ts'

// `year` and every Base UI prop fall through.
const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <YearCalendarPrimitive.Cell
    data-slot="year-calendar-cell"
    :class="cn(yearCalendarCellClassName, props.class)"
  >
    <slot />
  </YearCalendarPrimitive.Cell>
</template>
