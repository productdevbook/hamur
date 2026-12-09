<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    Scheduler as SchedulerPrimitive,
    type SchedulerEmptyProps,
  } from '@hamur/ui-svelte/scheduler'
  import { schedulerEmptyClassName } from '../../styles/scheduler.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: SchedulerEmptyProps & { class?: ClassValue } = $props()
</script>

<SchedulerPrimitive.Empty
  bind:ref
  data-slot="scheduler-empty"
  class={cn(schedulerEmptyClassName, className)}
  {...restProps}
/>
