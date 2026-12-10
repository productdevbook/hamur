<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    ProgressGroup as ProgressGroupPrimitive,
    type ProgressGroupItemProps,
  } from '@hamur/ui-svelte/progress-group'
  import { progressGroupItemClassName } from '../../styles/progress-group.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: ProgressGroupItemProps & { class?: ClassValue } = $props()
</script>

<ProgressGroupPrimitive.Item
  bind:ref
  data-slot="progress-group-item"
  class={cn(progressGroupItemClassName, className)}
  {...restProps}
/>
