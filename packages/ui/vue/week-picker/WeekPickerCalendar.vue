<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { WeekPicker as WeekPickerPrimitive } from '@hamur/ui-vue/week-picker'
import { weekCalendarClassName } from '../../styles/week-calendar.ts'
import { cn } from '../../styles/utils.ts'
import { WeekCalendarContent } from '../week-calendar'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <WeekPickerPrimitive.Calendar
    data-slot="week-picker-calendar"
    :class="cn(weekCalendarClassName, props.class)"
  >
    <slot>
      <WeekCalendarContent />
    </slot>
  </WeekPickerPrimitive.Calendar>
</template>
