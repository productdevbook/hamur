<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    Scheduler as SchedulerPrimitive,
    type SchedulerAgendaHeadingProps,
  } from '@hamur/ui-svelte/scheduler'
  import { schedulerAgendaHeadingClassName } from '../../styles/scheduler.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: SchedulerAgendaHeadingProps & { class?: ClassValue } = $props()
</script>

<SchedulerPrimitive.AgendaHeading
  bind:ref
  data-slot="scheduler-agenda-heading"
  class={cn(schedulerAgendaHeadingClassName, className)}
  {...restProps}
/>
