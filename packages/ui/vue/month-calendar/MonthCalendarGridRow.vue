<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { MonthCalendar as MonthCalendarPrimitive } from '@hamur/ui-vue/month-calendar'
import { monthCalendarRowClassName } from '../../styles/month-calendar.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <MonthCalendarPrimitive.GridRow
    data-slot="month-calendar-grid-row"
    :class="cn(monthCalendarRowClassName, props.class)"
  >
    <slot />
  </MonthCalendarPrimitive.GridRow>
</template>
