<script setup lang="ts">
import type { VariantProps } from 'class-variance-authority'
import type { HTMLAttributes } from 'vue'
import { MonthRangeCalendar as MonthRangeCalendarPrimitive } from '@hamur/ui-vue/month-range-calendar'
import { monthCalendarClassName } from '../../styles/month-calendar.ts'
import { cn } from '../../styles/utils.ts'
import type { buttonVariants } from '../button'
import { MonthCalendarContent } from '../month-calendar'

// No shadcn item: the Month Calendar's markup on the range Root, Base UI's ID as slug.
// `v-model:value` and every Root prop not declared here fall through.
const props = defineProps<{
  class?: HTMLAttributes['class']
  visibleYears?: number
  buttonVariant?: VariantProps<typeof buttonVariants>['variant']
}>()
</script>

<template>
  <MonthRangeCalendarPrimitive.Root
    data-slot="month-range-calendar"
    :class="cn(monthCalendarClassName, props.class)"
    :visible-years="visibleYears"
  >
    <slot>
      <MonthCalendarContent :years="visibleYears" :button-variant="buttonVariant" />
    </slot>
  </MonthRangeCalendarPrimitive.Root>
</template>
