<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { Scheduler as SchedulerPrimitive } from '@hamur/ui-vue/scheduler'
import { schedulerPlaceholderClassName } from '../../styles/scheduler.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <SchedulerPrimitive.Placeholder
    data-slot="scheduler-placeholder"
    :class="cn(schedulerPlaceholderClassName, props.class)"
  >
    <slot />
  </SchedulerPrimitive.Placeholder>
</template>
