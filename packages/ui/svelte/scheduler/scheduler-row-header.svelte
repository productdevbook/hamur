<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    Scheduler as SchedulerPrimitive,
    type SchedulerRowHeaderProps,
  } from '@hamur/ui-svelte/scheduler'
  import { schedulerRowHeaderClassName } from '../../styles/scheduler.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: SchedulerRowHeaderProps & { class?: ClassValue } = $props()
</script>

<SchedulerPrimitive.RowHeader
  bind:ref
  data-slot="scheduler-row-header"
  class={cn(schedulerRowHeaderClassName, className)}
  {...restProps}
/>
