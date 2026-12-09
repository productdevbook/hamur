<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { useSlots } from 'vue'
import { MonthCalendar as MonthCalendarPrimitive } from '@hamur/ui-vue/month-calendar'
import { monthCalendarPeriodClassName } from '../../styles/month-calendar.ts'
import { cn } from '../../styles/utils.ts'
import { buttonVariants } from '../button'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
const slots = useSlots()
</script>

<template>
  <MonthCalendarPrimitive.Month
    data-slot="month-calendar-month"
    :class="cn(buttonVariants({ variant: 'ghost' }), monthCalendarPeriodClassName, props.class)"
  >
    <template v-if="slots.default" #default="state">
      <slot v-bind="state" />
    </template>
  </MonthCalendarPrimitive.Month>
</template>
