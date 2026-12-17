<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import type { VariantProps } from 'class-variance-authority'
  import {
    InfiniteScroll as InfiniteScrollPrimitive,
    type InfiniteScrollTriggerProps,
  } from '@hamur/ui-svelte/infinite-scroll'
  import { infiniteScrollTriggerClassName } from '../../styles/infinite-scroll.ts'
  import { cn } from '../../styles/utils.ts'
  import { buttonVariants } from '../button'

  type ButtonVariants = VariantProps<typeof buttonVariants>

  let {
    ref = $bindable(null),
    class: className,
    variant = 'outline',
    size = 'sm',
    ...restProps
  }: InfiniteScrollTriggerProps & {
    ref?: HTMLButtonElement | null
    class?: ClassValue
    variant?: ButtonVariants['variant']
    size?: ButtonVariants['size']
  } = $props()
</script>

<InfiniteScrollPrimitive.Trigger
  bind:ref
  data-slot="infinite-scroll-trigger"
  class={cn(buttonVariants({ variant, size }), infiniteScrollTriggerClassName, className)}
  {...restProps}
/>
