<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    Scheduler as SchedulerPrimitive,
    type SchedulerAgendaProps,
  } from '@hamur/ui-svelte/scheduler'
  import { schedulerAgendaClassName } from '../../styles/scheduler.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: SchedulerAgendaProps & { class?: ClassValue } = $props()
</script>

<SchedulerPrimitive.Agenda
  bind:ref
  data-slot="scheduler-agenda"
  class={cn(schedulerAgendaClassName, className)}
  {...restProps}
/>
