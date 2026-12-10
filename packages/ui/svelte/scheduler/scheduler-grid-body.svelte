<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    Scheduler as SchedulerPrimitive,
    type SchedulerGridBodyProps,
  } from '@hamur/ui-svelte/scheduler'
  import { schedulerGridBodyClassName } from '../../styles/scheduler.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: SchedulerGridBodyProps & { class?: ClassValue } = $props()
</script>

<SchedulerPrimitive.GridBody
  bind:ref
  data-slot="scheduler-grid-body"
  class={cn(schedulerGridBodyClassName, className)}
  {...restProps}
/>
