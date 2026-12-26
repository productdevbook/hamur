<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import type { VariantProps } from 'class-variance-authority'
  import {
    MessageThread as MessageThreadPrimitive,
    type MessageThreadJumpToEndProps,
  } from '@hamur/ui-svelte/message-thread'
  import { messageThreadJumpToEndClassName } from '../../styles/message-thread.ts'
  import { cn } from '../../styles/utils.ts'
  import { buttonVariants } from '../button'

  type ButtonVariants = VariantProps<typeof buttonVariants>

  let {
    ref = $bindable(null),
    class: className,
    variant = 'default',
    size = 'sm',
    ...restProps,
  }: MessageThreadJumpToEndProps & {
    ref?: HTMLElementTagNameMap['button'] | null
    class?: ClassValue
  } & ButtonVariants = $props()
</script>

<MessageThreadPrimitive.JumpToEnd
  bind:ref
  data-slot="message-thread-jump-to-end"
  class={cn(buttonVariants({ variant, size }), messageThreadJumpToEndClassName, className)}
  {...restProps}
/>
