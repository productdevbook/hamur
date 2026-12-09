<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    ProgressGroup as ProgressGroupPrimitive,
    type ProgressGroupIndicatorProps,
  } from '@hamur/ui-svelte/progress-group'
  import { progressGroupIndicatorClassName } from '../../styles/progress-group.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: ProgressGroupIndicatorProps & { class?: ClassValue } = $props()
</script>

<ProgressGroupPrimitive.Indicator
  bind:ref
  data-slot="progress-group-indicator"
  class={cn(progressGroupIndicatorClassName, className)}
  {...restProps}
/>
