<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { Scheduler as SchedulerPrimitive } from '@hamur/ui-vue/scheduler'
import { schedulerMoreButtonClassName } from '../../styles/scheduler.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{
  class?: HTMLAttributes['class']
  date: string
  count: number
}>()
</script>

<template>
  <SchedulerPrimitive.MoreButton
    :date="date"
    :count="count"
    data-slot="scheduler-more-button"
    :class="cn(schedulerMoreButtonClassName, props.class)"
  >
    <slot />
  </SchedulerPrimitive.MoreButton>
</template>
