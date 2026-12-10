<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { YearCalendar as YearCalendarPrimitive } from '@hamur/ui-vue/year-calendar'
import { yearCalendarRowClassName } from '../../styles/year-calendar.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <YearCalendarPrimitive.GridRow
    data-slot="year-calendar-grid-row"
    :class="cn(yearCalendarRowClassName, props.class)"
  >
    <slot />
  </YearCalendarPrimitive.GridRow>
</template>
