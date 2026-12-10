<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { useSlots } from 'vue'
import { YearCalendar as YearCalendarPrimitive } from '@hamur/ui-vue/year-calendar'
import { yearCalendarYearClassName } from '../../styles/year-calendar.ts'
import { cn } from '../../styles/utils.ts'
import { buttonVariants } from '../button'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
const slots = useSlots()
</script>

<template>
  <YearCalendarPrimitive.Year
    data-slot="year-calendar-year"
    :class="cn(buttonVariants({ variant: 'ghost' }), yearCalendarYearClassName, props.class)"
  >
    <template v-if="slots.default" #default="state">
      <slot v-bind="state" />
    </template>
  </YearCalendarPrimitive.Year>
</template>
