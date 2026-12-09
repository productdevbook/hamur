<script setup lang="ts">
import type { VariantProps } from 'class-variance-authority'
import type { HTMLAttributes } from 'vue'
import { Scheduler as SchedulerPrimitive } from '@hamur/ui-vue/scheduler'
import { schedulerNavigationButtonClassName } from '../../styles/scheduler.ts'
import { cn } from '../../styles/utils.ts'
import { buttonVariants } from '../button'

const props = withDefaults(
  defineProps<{
    class?: HTMLAttributes['class']
    variant?: VariantProps<typeof buttonVariants>['variant']
    size?: VariantProps<typeof buttonVariants>['size']
  }>(),
  { variant: 'outline', size: 'sm' },
)
</script>

<template>
  <SchedulerPrimitive.TodayButton
    data-slot="scheduler-today-button"
    :class="cn(buttonVariants({ variant, size }), schedulerNavigationButtonClassName, props.class)"
  >
    <template v-if="$slots.default" #default>
      <slot />
    </template>
  </SchedulerPrimitive.TodayButton>
</template>
