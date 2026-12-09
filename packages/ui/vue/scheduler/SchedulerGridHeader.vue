<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { Scheduler as SchedulerPrimitive } from '@hamur/ui-vue/scheduler'
import { schedulerGridHeaderClassName } from '../../styles/scheduler.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <SchedulerPrimitive.GridHeader
    data-slot="scheduler-grid-header"
    :class="cn(schedulerGridHeaderClassName, props.class)"
  >
    <slot />
  </SchedulerPrimitive.GridHeader>
</template>
