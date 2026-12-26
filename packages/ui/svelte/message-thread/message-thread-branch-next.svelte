<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import type { VariantProps } from 'class-variance-authority'
  import {
    MessageThread as MessageThreadPrimitive,
    type MessageThreadBranchNextProps,
  } from '@hamur/ui-svelte/message-thread'
  import { messageThreadBranchNextClassName } from '../../styles/message-thread.ts'
  import { cn } from '../../styles/utils.ts'
  import { buttonVariants } from '../button'

  type ButtonVariants = VariantProps<typeof buttonVariants>

  let {
    ref = $bindable(null),
    class: className,
    variant = 'ghost',
    size = 'xs',
    ...restProps,
  }: MessageThreadBranchNextProps & {
    class?: ClassValue
  } & ButtonVariants = $props()
</script>

<MessageThreadPrimitive.BranchNext
  bind:ref
  data-slot="message-thread-branch-next"
  class={cn(buttonVariants({ variant, size }), messageThreadBranchNextClassName, className)}
  {...restProps}
/>
