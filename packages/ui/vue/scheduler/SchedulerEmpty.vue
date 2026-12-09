<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { Scheduler as SchedulerPrimitive } from '@hamur/ui-vue/scheduler'
import { schedulerEmptyClassName } from '../../styles/scheduler.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <SchedulerPrimitive.Empty
    data-slot="scheduler-empty"
    :class="cn(schedulerEmptyClassName, props.class)"
  >
    <slot />
  </SchedulerPrimitive.Empty>
</template>
