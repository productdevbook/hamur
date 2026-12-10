<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    Scheduler as SchedulerPrimitive,
    type SchedulerAgendaDayProps,
  } from '@hamur/ui-svelte/scheduler'
  import { schedulerAgendaDayClassName } from '../../styles/scheduler.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: SchedulerAgendaDayProps & { class?: ClassValue } = $props()
</script>

<SchedulerPrimitive.AgendaDay
  bind:ref
  data-slot="scheduler-agenda-day"
  class={cn(schedulerAgendaDayClassName, className)}
  {...restProps}
/>
