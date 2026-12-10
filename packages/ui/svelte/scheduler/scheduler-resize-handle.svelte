<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    Scheduler as SchedulerPrimitive,
    type SchedulerResizeHandleProps,
  } from '@hamur/ui-svelte/scheduler'
  import { schedulerResizeHandleClassName } from '../../styles/scheduler.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: SchedulerResizeHandleProps & { class?: ClassValue } = $props()
</script>

<SchedulerPrimitive.ResizeHandle
  bind:ref
  data-slot="scheduler-resize-handle"
  class={cn(schedulerResizeHandleClassName, className)}
  {...restProps}
/>
