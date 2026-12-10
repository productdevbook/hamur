<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    ProgressGroup as ProgressGroupPrimitive,
    type ProgressGroupLabelProps,
  } from '@hamur/ui-svelte/progress-group'
  import { progressGroupLabelClassName } from '../../styles/progress-group.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: ProgressGroupLabelProps & { class?: ClassValue } = $props()
</script>

<ProgressGroupPrimitive.Label
  bind:ref
  data-slot="progress-group-label"
  class={cn(progressGroupLabelClassName, className)}
  {...restProps}
/>
