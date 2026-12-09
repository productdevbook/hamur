<script lang="ts">
  import type { VariantProps } from 'class-variance-authority'
  import type { ClassValue } from 'svelte/elements'
  import {
    Scheduler as SchedulerPrimitive,
    type SchedulerPrevButtonProps,
  } from '@hamur/ui-svelte/scheduler'
  import {
    schedulerNavigationButtonClassName,
    schedulerNavigationIconClassName,
  } from '../../styles/scheduler.ts'
  import { cn } from '../../styles/utils.ts'
  import { buttonVariants } from '../button'

  let {
    ref = $bindable(null),
    class: className,
    variant = 'outline',
    size = 'icon-sm',
    children,
    ...restProps
  }: SchedulerPrevButtonProps & {
    class?: ClassValue
    variant?: VariantProps<typeof buttonVariants>['variant']
    size?: VariantProps<typeof buttonVariants>['size']
  } = $props()
</script>

<SchedulerPrimitive.PrevButton
  bind:ref
  data-slot="scheduler-prev-button"
  class={cn(buttonVariants({ variant, size }), schedulerNavigationButtonClassName, className)}
  {...restProps}
>
  {#if children}
    {@render children()}
  {:else}
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      stroke-width="2"
      stroke-linecap="round"
      stroke-linejoin="round"
      aria-hidden="true"
      class={schedulerNavigationIconClassName}
    >
      <path d="m15 18-6-6 6-6" />
    </svg>
  {/if}
</SchedulerPrimitive.PrevButton>
