<script setup lang="ts">
import type { VariantProps } from 'class-variance-authority'
import type { HTMLAttributes } from 'vue'
import { YearCalendar as YearCalendarPrimitive } from '@hamur/ui-vue/year-calendar'
import { yearCalendarClassName } from '../../styles/year-calendar.ts'
import { cn } from '../../styles/utils.ts'
import type { buttonVariants } from '../button'
import YearCalendarContent from './YearCalendarContent.vue'

// No shadcn item: one name per Base UI part (docs/design/log/month-year-picker.md).
// `v-model:value` and every Root prop not declared here fall through.
const props = defineProps<{
  class?: HTMLAttributes['class']
  buttonVariant?: VariantProps<typeof buttonVariants>['variant']
}>()
</script>

<template>
  <YearCalendarPrimitive.Root
    data-slot="year-calendar"
    :class="cn(yearCalendarClassName, props.class)"
  >
    <slot>
      <YearCalendarContent :button-variant="buttonVariant" />
    </slot>
  </YearCalendarPrimitive.Root>
</template>
