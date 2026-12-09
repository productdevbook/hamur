<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    Scheduler as SchedulerPrimitive,
    type SchedulerNowIndicatorProps,
  } from '@hamur/ui-svelte/scheduler'
  import { schedulerNowIndicatorClassName } from '../../styles/scheduler.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: SchedulerNowIndicatorProps & { class?: ClassValue } = $props()
</script>

<SchedulerPrimitive.NowIndicator
  bind:ref
  data-slot="scheduler-now-indicator"
  class={cn(schedulerNowIndicatorClassName, className)}
  {...restProps}
/>
