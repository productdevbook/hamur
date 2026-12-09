<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    Scheduler as SchedulerPrimitive,
    type SchedulerMoveHandleProps,
  } from '@hamur/ui-svelte/scheduler'
  import {
    schedulerMoveHandleClassName,
    schedulerMoveHandleIconClassName,
  } from '../../styles/scheduler.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    children,
    ...restProps
  }: SchedulerMoveHandleProps & { class?: ClassValue } = $props()
</script>

<SchedulerPrimitive.MoveHandle
  bind:ref
  data-slot="scheduler-move-handle"
  class={cn(schedulerMoveHandleClassName, className)}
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
      class={schedulerMoveHandleIconClassName}
    >
      <circle cx="9" cy="12" r="1" />
      <circle cx="9" cy="5" r="1" />
      <circle cx="9" cy="19" r="1" />
      <circle cx="15" cy="12" r="1" />
      <circle cx="15" cy="5" r="1" />
      <circle cx="15" cy="19" r="1" />
    </svg>
  {/if}
</SchedulerPrimitive.MoveHandle>
