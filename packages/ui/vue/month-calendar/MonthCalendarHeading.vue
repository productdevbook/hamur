<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { useSlots } from 'vue'
import { MonthCalendar as MonthCalendarPrimitive } from '@hamur/ui-vue/month-calendar'
import { monthCalendarHeadingClassName } from '../../styles/month-calendar.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
const slots = useSlots()
</script>

<template>
  <MonthCalendarPrimitive.Heading
    data-slot="month-calendar-heading"
    :class="cn(monthCalendarHeadingClassName, props.class)"
  >
    <template v-if="slots.default" #default>
      <slot />
    </template>
  </MonthCalendarPrimitive.Heading>
</template>
