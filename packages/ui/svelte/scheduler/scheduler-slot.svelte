<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    Scheduler as SchedulerPrimitive,
    type SchedulerSlotProps,
  } from '@hamur/ui-svelte/scheduler'
  import { schedulerSlotClassName } from '../../styles/scheduler.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: SchedulerSlotProps & { class?: ClassValue } = $props()
</script>

<SchedulerPrimitive.Slot
  bind:ref
  data-slot="scheduler-slot"
  class={cn(schedulerSlotClassName, className)}
  {...restProps}
/>
