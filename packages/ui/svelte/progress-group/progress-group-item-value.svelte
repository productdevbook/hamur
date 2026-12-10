<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import { ProgressGroup as ProgressGroupPrimitive } from '@hamur/ui-svelte/progress-group'
  import type { ProgressValueProps } from '@hamur/ui-svelte/progress'
  import { progressGroupItemValueClassName } from '../../styles/progress-group.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: ProgressValueProps & { class?: ClassValue } = $props()
</script>

<ProgressGroupPrimitive.ItemValue
  bind:ref
  data-slot="progress-group-item-value"
  class={cn(progressGroupItemValueClassName, className)}
  {...restProps}
/>
