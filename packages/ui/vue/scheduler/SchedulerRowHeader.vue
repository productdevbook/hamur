<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { Scheduler as SchedulerPrimitive } from '@hamur/ui-vue/scheduler'
import { schedulerRowHeaderClassName } from '../../styles/scheduler.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <SchedulerPrimitive.RowHeader
    data-slot="scheduler-row-header"
    :class="cn(schedulerRowHeaderClassName, props.class)"
  >
    <template v-if="$slots.default" #default>
      <slot />
    </template>
  </SchedulerPrimitive.RowHeader>
</template>
