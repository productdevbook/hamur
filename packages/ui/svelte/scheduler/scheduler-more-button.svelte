<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    Scheduler as SchedulerPrimitive,
    type SchedulerMoreButtonProps,
  } from '@hamur/ui-svelte/scheduler'
  import { schedulerMoreButtonClassName } from '../../styles/scheduler.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: SchedulerMoreButtonProps & { class?: ClassValue } = $props()
</script>

<SchedulerPrimitive.MoreButton
  bind:ref
  data-slot="scheduler-more-button"
  class={cn(schedulerMoreButtonClassName, className)}
  {...restProps}
/>
