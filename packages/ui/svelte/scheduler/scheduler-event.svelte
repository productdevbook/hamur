<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    Scheduler as SchedulerPrimitive,
    type SchedulerEventProps,
  } from '@hamur/ui-svelte/scheduler'
  import { schedulerEventClassName } from '../../styles/scheduler.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: SchedulerEventProps & { class?: ClassValue } = $props()
</script>

<SchedulerPrimitive.Event
  bind:ref
  data-slot="scheduler-event"
  class={cn(schedulerEventClassName, className)}
  {...restProps}
/>
