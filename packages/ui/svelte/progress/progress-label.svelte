<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    Progress as ProgressPrimitive,
    type ProgressLabelProps,
  } from '@hamur/ui-svelte/progress'
  import { progressLabelClassName } from '../../styles/progress.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: ProgressLabelProps & { class?: ClassValue } = $props()
</script>

<ProgressPrimitive.Label
  bind:ref
  data-slot="progress-label"
  class={cn(progressLabelClassName, className)}
  {...restProps}
/>
