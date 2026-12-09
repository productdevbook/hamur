<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    Progress as ProgressPrimitive,
    type ProgressIndicatorProps,
  } from '@hamur/ui-svelte/progress'
  import { progressIndicatorClassName } from '../../styles/progress.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: ProgressIndicatorProps & { class?: ClassValue } = $props()
</script>

<ProgressPrimitive.Indicator
  bind:ref
  data-slot="progress-indicator"
  class={cn(progressIndicatorClassName, className)}
  {...restProps}
/>
