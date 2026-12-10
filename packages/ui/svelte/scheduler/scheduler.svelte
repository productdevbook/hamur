<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    Scheduler as SchedulerPrimitive,
    type SchedulerRootProps,
  } from '@hamur/ui-svelte/scheduler'
  import { schedulerClassName } from '../../styles/scheduler.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: SchedulerRootProps & { class?: ClassValue } = $props()
</script>

<SchedulerPrimitive.Root
  bind:ref
  data-slot="scheduler"
  class={cn(schedulerClassName, className)}
  {...restProps}
/>
