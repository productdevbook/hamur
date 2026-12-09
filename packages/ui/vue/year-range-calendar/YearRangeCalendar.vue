<script setup lang="ts">
import type { VariantProps } from 'class-variance-authority'
import type { HTMLAttributes } from 'vue'
import { YearRangeCalendar as YearRangeCalendarPrimitive } from '@hamur/ui-vue/year-range-calendar'
import { yearCalendarClassName } from '../../styles/year-calendar.ts'
import { cn } from '../../styles/utils.ts'
import type { buttonVariants } from '../button'
import { YearCalendarContent } from '../year-calendar'

// No shadcn item: the Year Calendar's markup on the range Root, Base UI's ID as slug.
// `v-model:value` and every Root prop not declared here fall through.
const props = defineProps<{
  class?: HTMLAttributes['class']
  buttonVariant?: VariantProps<typeof buttonVariants>['variant']
}>()
</script>

<template>
  <YearRangeCalendarPrimitive.Root
    data-slot="year-range-calendar"
    :class="cn(yearCalendarClassName, props.class)"
  >
    <slot>
      <YearCalendarContent :button-variant="buttonVariant" />
    </slot>
  </YearRangeCalendarPrimitive.Root>
</template>
