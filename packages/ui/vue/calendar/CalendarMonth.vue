<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { useSlots } from 'vue'
import { Calendar as CalendarPrimitive } from '@hamur/ui-vue/calendar'
import { calendarPeriodClassName } from '../../styles/calendar.ts'
import { cn } from '../../styles/utils.ts'
import { buttonVariants } from '../button'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
const slots = useSlots()
</script>

<template>
  <CalendarPrimitive.Month
    data-slot="calendar-month-label"
    :class="cn(buttonVariants({ variant: 'ghost' }), calendarPeriodClassName, props.class)"
  >
    <template v-if="slots.default" #default="state">
      <slot v-bind="state" />
    </template>
  </CalendarPrimitive.Month>
</template>
