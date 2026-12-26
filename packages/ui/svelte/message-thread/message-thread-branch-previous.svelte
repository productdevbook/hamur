<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import type { VariantProps } from 'class-variance-authority'
  import {
    MessageThread as MessageThreadPrimitive,
    type MessageThreadBranchPreviousProps,
  } from '@hamur/ui-svelte/message-thread'
  import { messageThreadBranchPreviousClassName } from '../../styles/message-thread.ts'
  import { cn } from '../../styles/utils.ts'
  import { buttonVariants } from '../button'

  type ButtonVariants = VariantProps<typeof buttonVariants>

  let {
    ref = $bindable(null),
    class: className,
    variant = 'ghost',
    size = 'xs',
    ...restProps,
  }: MessageThreadBranchPreviousProps & {
    class?: ClassValue
  } & ButtonVariants = $props()
</script>

<MessageThreadPrimitive.BranchPrevious
  bind:ref
  data-slot="message-thread-branch-previous"
  class={cn(buttonVariants({ variant, size }), messageThreadBranchPreviousClassName, className)}
  {...restProps}
/>
