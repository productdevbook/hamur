<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { Scheduler as SchedulerPrimitive } from '@hamur/ui-vue/scheduler'
import { schedulerNowIndicatorClassName } from '../../styles/scheduler.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <SchedulerPrimitive.NowIndicator
    data-slot="scheduler-now-indicator"
    :class="cn(schedulerNowIndicatorClassName, props.class)"
  >
    <slot />
  </SchedulerPrimitive.NowIndicator>
</template>
