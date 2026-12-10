<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    Scheduler as SchedulerPrimitive,
    type SchedulerHeadingProps,
  } from '@hamur/ui-svelte/scheduler'
  import { schedulerHeadingClassName } from '../../styles/scheduler.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: SchedulerHeadingProps & { class?: ClassValue } = $props()
</script>

<SchedulerPrimitive.Heading
  bind:ref
  data-slot="scheduler-heading"
  class={cn(schedulerHeadingClassName, className)}
  {...restProps}
/>
