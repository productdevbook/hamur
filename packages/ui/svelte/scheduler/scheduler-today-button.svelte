<script lang="ts">
  import type { VariantProps } from 'class-variance-authority'
  import type { ClassValue } from 'svelte/elements'
  import {
    Scheduler as SchedulerPrimitive,
    type SchedulerTodayButtonProps,
  } from '@hamur/ui-svelte/scheduler'
  import { schedulerNavigationButtonClassName } from '../../styles/scheduler.ts'
  import { cn } from '../../styles/utils.ts'
  import { buttonVariants } from '../button'

  let {
    ref = $bindable(null),
    class: className,
    variant = 'outline',
    size = 'sm',
    ...restProps
  }: SchedulerTodayButtonProps & {
    class?: ClassValue
    variant?: VariantProps<typeof buttonVariants>['variant']
    size?: VariantProps<typeof buttonVariants>['size']
  } = $props()
</script>

<SchedulerPrimitive.TodayButton
  bind:ref
  data-slot="scheduler-today-button"
  class={cn(buttonVariants({ variant, size }), schedulerNavigationButtonClassName, className)}
  {...restProps}
/>
