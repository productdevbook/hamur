<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    Scheduler as SchedulerPrimitive,
    type SchedulerPlaceholderProps,
  } from '@hamur/ui-svelte/scheduler'
  import { schedulerPlaceholderClassName } from '../../styles/scheduler.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: SchedulerPlaceholderProps & { class?: ClassValue } = $props()
</script>

<SchedulerPrimitive.Placeholder
  bind:ref
  data-slot="scheduler-placeholder"
  class={cn(schedulerPlaceholderClassName, className)}
  {...restProps}
/>
