<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { Scheduler as SchedulerPrimitive } from '@hamur/ui-vue/scheduler'
import { schedulerGridRowClassName } from '../../styles/scheduler.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <SchedulerPrimitive.GridRow
    data-slot="scheduler-grid-row"
    :class="cn(schedulerGridRowClassName, props.class)"
  >
    <slot />
  </SchedulerPrimitive.GridRow>
</template>
