<script lang="ts">
  import { SwipeActions as SwipeActionsPrimitive } from '@hamur/ui-svelte/swipe-actions'
  import type { SwipeActionsRootProps } from '@hamur/ui-svelte/swipe-actions'
  import { swipeActionsClassName } from '../../styles/swipe-actions.ts'
  import { cn } from '../../styles/utils.ts'
  import type { ClassValue } from 'svelte/elements'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps,
  }: SwipeActionsRootProps & {
    class?: ClassValue
  } = $props()
</script>

<SwipeActionsPrimitive.Root
  bind:ref
  data-slot="swipe-actions"
  class={cn(swipeActionsClassName, className)}
  {...restProps}
/>
