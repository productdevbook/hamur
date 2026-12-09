<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    Scheduler as SchedulerPrimitive,
    type SchedulerGridProps,
  } from '@hamur/ui-svelte/scheduler'
  import { schedulerGridClassName } from '../../styles/scheduler.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: SchedulerGridProps & { class?: ClassValue } = $props()
</script>

<SchedulerPrimitive.Grid
  bind:ref
  data-slot="scheduler-grid"
  class={cn(schedulerGridClassName, className)}
  {...restProps}
/>
