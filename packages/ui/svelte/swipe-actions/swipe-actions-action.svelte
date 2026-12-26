<script lang="ts">
  import { SwipeActions as SwipeActionsPrimitive } from '@hamur/ui-svelte/swipe-actions'
  import type { SwipeActionsActionProps } from '@hamur/ui-svelte/swipe-actions'
  import { swipeActionsActionClassName } from '../../styles/swipe-actions.ts'
  import { cn } from '../../styles/utils.ts'
  import type { VariantProps } from 'class-variance-authority'
  import { buttonVariants } from '../button'
  import type { ClassValue } from 'svelte/elements'

  let {
    ref = $bindable(null),
    class: className,
    variant = 'default',
    size = 'sm',
    ...restProps,
  }: SwipeActionsActionProps & {
    class?: ClassValue
    variant?: VariantProps<typeof buttonVariants>['variant']
    size?: VariantProps<typeof buttonVariants>['size']
  } = $props()
</script>

<SwipeActionsPrimitive.Action
  bind:ref
  data-slot="swipe-actions-action"
  class={cn(buttonVariants({ variant, size }), swipeActionsActionClassName, className)}
  {...restProps}
/>
