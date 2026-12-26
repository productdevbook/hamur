<script lang="ts">
  import { SwipeActions as SwipeActionsPrimitive } from '@hamur/ui-svelte/swipe-actions'
  import type { SwipeActionsContentProps } from '@hamur/ui-svelte/swipe-actions'
  import { swipeActionsContentClassName } from '../../styles/swipe-actions.ts'
  import { cn } from '../../styles/utils.ts'
  import type { ClassValue } from 'svelte/elements'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps,
  }: SwipeActionsContentProps & {
    class?: ClassValue
  } = $props()
</script>

<SwipeActionsPrimitive.Content
  bind:ref
  data-slot="swipe-actions-content"
  class={cn(swipeActionsContentClassName, className)}
  {...restProps}
/>
