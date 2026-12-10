<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    Scheduler as SchedulerPrimitive,
    type SchedulerGridHeaderProps,
  } from '@hamur/ui-svelte/scheduler'
  import { schedulerGridHeaderClassName } from '../../styles/scheduler.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: SchedulerGridHeaderProps & { class?: ClassValue } = $props()
</script>

<SchedulerPrimitive.GridHeader
  bind:ref
  data-slot="scheduler-grid-header"
  class={cn(schedulerGridHeaderClassName, className)}
  {...restProps}
/>
