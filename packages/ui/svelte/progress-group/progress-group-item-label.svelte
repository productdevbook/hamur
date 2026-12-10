<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import { ProgressGroup as ProgressGroupPrimitive } from '@hamur/ui-svelte/progress-group'
  import type { ProgressLabelProps } from '@hamur/ui-svelte/progress'
  import { progressGroupItemLabelClassName } from '../../styles/progress-group.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: ProgressLabelProps & { class?: ClassValue } = $props()
</script>

<ProgressGroupPrimitive.ItemLabel
  bind:ref
  data-slot="progress-group-item-label"
  class={cn(progressGroupItemLabelClassName, className)}
  {...restProps}
/>
