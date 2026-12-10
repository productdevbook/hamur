<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { Scheduler as SchedulerPrimitive, type SchedulerGridData } from '@hamur/ui-vue/scheduler'
import { schedulerGridClassName } from '../../styles/scheduler.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
defineSlots<{ default?: (grid: SchedulerGridData) => unknown }>()
</script>

<template>
  <SchedulerPrimitive.Grid
    data-slot="scheduler-grid"
    :class="cn(schedulerGridClassName, props.class)"
  >
    <template #default="grid">
      <slot v-bind="grid as unknown as SchedulerGridData" />
    </template>
  </SchedulerPrimitive.Grid>
</template>
