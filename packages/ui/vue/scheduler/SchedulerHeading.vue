<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { Scheduler as SchedulerPrimitive } from '@hamur/ui-vue/scheduler'
import { schedulerHeadingClassName } from '../../styles/scheduler.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <SchedulerPrimitive.Heading
    data-slot="scheduler-heading"
    :class="cn(schedulerHeadingClassName, props.class)"
  >
    <template v-if="$slots.default" #default>
      <slot />
    </template>
  </SchedulerPrimitive.Heading>
</template>
