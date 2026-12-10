<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { useSlots } from 'vue'
import { Calendar as CalendarPrimitive } from '@hamur/ui-vue/calendar'
import { calendarDayClassName } from '../../styles/calendar.ts'
import { cn } from '../../styles/utils.ts'
import { buttonVariants } from '../button'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
const slots = useSlots()
</script>

<template>
  <CalendarPrimitive.Day
    data-slot="calendar-day"
    :class="
      cn(buttonVariants({ variant: 'ghost', size: 'icon' }), calendarDayClassName, props.class)
    "
  >
    <template v-if="slots.default" #default="state">
      <slot v-bind="state" />
    </template>
  </CalendarPrimitive.Day>
</template>
