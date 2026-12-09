<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    ProgressGroup as ProgressGroupPrimitive,
    type ProgressGroupRootProps,
  } from '@hamur/ui-svelte/progress-group'
  import { progressGroupClassName } from '../../styles/progress-group.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: ProgressGroupRootProps & { class?: ClassValue } = $props()
</script>

<ProgressGroupPrimitive.Root
  bind:ref
  data-slot="progress-group"
  class={cn(progressGroupClassName, className)}
  {...restProps}
/>
