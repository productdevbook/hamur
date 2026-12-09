<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { Scheduler as SchedulerPrimitive } from '@hamur/ui-vue/scheduler'
import { schedulerSlotClassName } from '../../styles/scheduler.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <SchedulerPrimitive.Slot
    data-slot="scheduler-slot"
    :class="cn(schedulerSlotClassName, props.class)"
  >
    <slot />
  </SchedulerPrimitive.Slot>
</template>
