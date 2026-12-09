<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    Scheduler as SchedulerPrimitive,
    type SchedulerHeaderCellProps,
  } from '@hamur/ui-svelte/scheduler'
  import { schedulerHeaderCellClassName } from '../../styles/scheduler.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: SchedulerHeaderCellProps & { class?: ClassValue } = $props()
</script>

<SchedulerPrimitive.HeaderCell
  bind:ref
  data-slot="scheduler-header-cell"
  class={cn(schedulerHeaderCellClassName, className)}
  {...restProps}
/>
