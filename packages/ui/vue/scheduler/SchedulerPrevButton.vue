<script setup lang="ts">
import type { VariantProps } from 'class-variance-authority'
import type { HTMLAttributes } from 'vue'
import { Scheduler as SchedulerPrimitive } from '@hamur/ui-vue/scheduler'
import {
  schedulerNavigationButtonClassName,
  schedulerNavigationIconClassName,
} from '../../styles/scheduler.ts'
import { cn } from '../../styles/utils.ts'
import { buttonVariants } from '../button'

const props = withDefaults(
  defineProps<{
    class?: HTMLAttributes['class']
    variant?: VariantProps<typeof buttonVariants>['variant']
    size?: VariantProps<typeof buttonVariants>['size']
  }>(),
  { variant: 'outline', size: 'icon-sm' },
)
</script>

<template>
  <SchedulerPrimitive.PrevButton
    data-slot="scheduler-prev-button"
    :class="cn(buttonVariants({ variant, size }), schedulerNavigationButtonClassName, props.class)"
  >
    <slot>
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        stroke-width="2"
        stroke-linecap="round"
        stroke-linejoin="round"
        aria-hidden="true"
        :class="schedulerNavigationIconClassName"
      >
        <path d="m15 18-6-6 6-6" />
      </svg>
    </slot>
  </SchedulerPrimitive.PrevButton>
</template>
