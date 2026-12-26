<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    MessageThread as MessageThreadPrimitive,
    type MessageThreadBranchCountProps,
  } from '@hamur/ui-svelte/message-thread'
  import { messageThreadBranchCountClassName } from '../../styles/message-thread.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps,
  }: MessageThreadBranchCountProps & {
    class?: ClassValue
  } = $props()
</script>

<MessageThreadPrimitive.BranchCount
  bind:ref
  data-slot="message-thread-branch-count"
  class={cn(messageThreadBranchCountClassName, className)}
  {...restProps}
/>
