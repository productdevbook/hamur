<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    ProgressGroup as ProgressGroupPrimitive,
    type ProgressGroupValueProps,
  } from '@hamur/ui-svelte/progress-group'
  import { progressGroupValueClassName } from '../../styles/progress-group.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: ProgressGroupValueProps & { class?: ClassValue } = $props()
</script>

<ProgressGroupPrimitive.Value
  bind:ref
  data-slot="progress-group-value"
  class={cn(progressGroupValueClassName, className)}
  {...restProps}
/>
