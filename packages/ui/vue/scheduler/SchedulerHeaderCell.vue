<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { Scheduler as SchedulerPrimitive } from '@hamur/ui-vue/scheduler'
import { schedulerHeaderCellClassName } from '../../styles/scheduler.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <SchedulerPrimitive.HeaderCell
    data-slot="scheduler-header-cell"
    :class="cn(schedulerHeaderCellClassName, props.class)"
  >
    <template v-if="$slots.default" #default>
      <slot />
    </template>
  </SchedulerPrimitive.HeaderCell>
</template>
