<script setup lang="ts">
import type { VariantProps } from 'class-variance-authority'
import type { HTMLAttributes } from 'vue'
import { Calendar as CalendarPrimitive } from '@hamur/ui-vue/calendar'
import { calendarClassName } from '../../styles/calendar.ts'
import { cn } from '../../styles/utils.ts'
import type { buttonVariants } from '../button'
import CalendarContent from './CalendarContent.vue'

// `v-model:value` and every Root prop not declared here fall through.
const props = withDefaults(
  defineProps<{
    class?: HTMLAttributes['class']
    visibleMonths?: number
    views?: InstanceType<typeof CalendarPrimitive.Root>['$props']['views']
    buttonVariant?: VariantProps<typeof buttonVariants>['variant']
    showOutsideDays?: boolean
  }>(),
  { showOutsideDays: true },
)
</script>

<template>
  <CalendarPrimitive.Root
    data-slot="calendar"
    :class="cn(calendarClassName, props.class)"
    :visible-months="visibleMonths"
    :views="views"
  >
    <slot>
      <CalendarContent
        :months="visibleMonths"
        :button-variant="buttonVariant"
        :show-outside-days="showOutsideDays"
        :views="views !== undefined"
      />
    </slot>
  </CalendarPrimitive.Root>
</template>
