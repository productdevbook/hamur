<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    Scheduler as SchedulerPrimitive,
    type SchedulerGridRowProps,
  } from '@hamur/ui-svelte/scheduler'
  import { schedulerGridRowClassName } from '../../styles/scheduler.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: SchedulerGridRowProps & { class?: ClassValue } = $props()
</script>

<SchedulerPrimitive.GridRow
  bind:ref
  data-slot="scheduler-grid-row"
  class={cn(schedulerGridRowClassName, className)}
  {...restProps}
/>
