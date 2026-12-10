<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { Scheduler as SchedulerPrimitive } from '@hamur/ui-vue/scheduler'
import { schedulerGridClassName } from '../../styles/scheduler.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <SchedulerPrimitive.Grid
    data-slot="scheduler-grid"
    :class="cn(schedulerGridClassName, props.class)"
  >
    <template #default="grid">
      <slot v-bind="grid" />
    </template>
  </SchedulerPrimitive.Grid>
</template>
