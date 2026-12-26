<script lang="ts">
  import { SwipeActions as SwipeActionsPrimitive } from '@hamur/ui-svelte/swipe-actions'
  import type { SwipeActionsActionsProps } from '@hamur/ui-svelte/swipe-actions'
  import { swipeActionsActionsClassName } from '../../styles/swipe-actions.ts'
  import { cn } from '../../styles/utils.ts'
  import type { ClassValue } from 'svelte/elements'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps,
  }: SwipeActionsActionsProps & {
    class?: ClassValue
  } = $props()
</script>

<SwipeActionsPrimitive.Actions
  bind:ref
  data-slot="swipe-actions-actions"
  class={cn(swipeActionsActionsClassName, className)}
  {...restProps}
/>
