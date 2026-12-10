<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { useSlots } from 'vue'
import { YearCalendar as YearCalendarPrimitive } from '@hamur/ui-vue/year-calendar'
import { yearCalendarHeadingClassName } from '../../styles/year-calendar.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
const slots = useSlots()
</script>

<template>
  <YearCalendarPrimitive.Heading
    data-slot="year-calendar-heading"
    :class="cn(yearCalendarHeadingClassName, props.class)"
  >
    <template v-if="slots.default" #default>
      <slot />
    </template>
  </YearCalendarPrimitive.Heading>
</template>
