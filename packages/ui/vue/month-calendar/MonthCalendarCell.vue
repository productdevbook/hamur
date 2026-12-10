<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { MonthCalendar as MonthCalendarPrimitive } from '@hamur/ui-vue/month-calendar'
import { monthCalendarCellClassName } from '../../styles/month-calendar.ts'
import { cn } from '../../styles/utils.ts'

// `month` or `year` and every Base UI prop fall through.
const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <MonthCalendarPrimitive.Cell
    data-slot="month-calendar-cell"
    :class="cn(monthCalendarCellClassName, props.class)"
  >
    <slot />
  </MonthCalendarPrimitive.Cell>
</template>
