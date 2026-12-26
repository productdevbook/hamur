<script lang="ts">
  import { SwipeActions as SwipeActionsPrimitive } from '@hamur/ui-svelte/swipe-actions'
  import type { SwipeActionsTriggerProps } from '@hamur/ui-svelte/swipe-actions'
  import { swipeActionsTriggerClassName } from '../../styles/swipe-actions.ts'
  import { cn } from '../../styles/utils.ts'
  import type { VariantProps } from 'class-variance-authority'
  import { buttonVariants } from '../button'
  import type { ClassValue } from 'svelte/elements'

  let {
    ref = $bindable(null),
    class: className,
    variant = 'ghost',
    size = 'sm',
    ...restProps,
  }: SwipeActionsTriggerProps & {
    class?: ClassValue
    variant?: VariantProps<typeof buttonVariants>['variant']
    size?: VariantProps<typeof buttonVariants>['size']
  } = $props()
</script>

<SwipeActionsPrimitive.Trigger
  bind:ref
  data-slot="swipe-actions-trigger"
  class={cn(buttonVariants({ variant, size }), swipeActionsTriggerClassName, className)}
  {...restProps}
/>
