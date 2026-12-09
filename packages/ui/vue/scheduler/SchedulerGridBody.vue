<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { Scheduler as SchedulerPrimitive } from '@hamur/ui-vue/scheduler'
import { schedulerGridBodyClassName } from '../../styles/scheduler.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <SchedulerPrimitive.GridBody
    data-slot="scheduler-grid-body"
    :class="cn(schedulerGridBodyClassName, props.class)"
  >
    <slot />
  </SchedulerPrimitive.GridBody>
</template>
