<script setup lang="ts">
import type { VariantProps } from 'class-variance-authority'
import type { HTMLAttributes } from 'vue'
import { MonthCalendar as MonthCalendarPrimitive } from '@hamur/ui-vue/month-calendar'
import { monthCalendarClassName } from '../../styles/month-calendar.ts'
import { cn } from '../../styles/utils.ts'
import type { buttonVariants } from '../button'
import MonthCalendarContent from './MonthCalendarContent.vue'

// No shadcn item: one name per Base UI part (docs/design/log/month-year-picker.md).
// `v-model:value` and every Root prop not declared here fall through.
const props = defineProps<{
  class?: HTMLAttributes['class']
  visibleYears?: number
  buttonVariant?: VariantProps<typeof buttonVariants>['variant']
}>()
</script>

<template>
  <MonthCalendarPrimitive.Root
    data-slot="month-calendar"
    :class="cn(monthCalendarClassName, props.class)"
    :visible-years="visibleYears"
  >
    <slot>
      <MonthCalendarContent :years="visibleYears" :button-variant="buttonVariant" />
    </slot>
  </MonthCalendarPrimitive.Root>
</template>
