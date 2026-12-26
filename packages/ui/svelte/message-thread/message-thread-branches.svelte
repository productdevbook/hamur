<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    MessageThread as MessageThreadPrimitive,
    type MessageThreadBranchesProps,
  } from '@hamur/ui-svelte/message-thread'
  import { messageThreadBranchesClassName } from '../../styles/message-thread.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps,
  }: MessageThreadBranchesProps & {
    class?: ClassValue
  } = $props()
</script>

<MessageThreadPrimitive.Branches
  bind:ref
  data-slot="message-thread-branches"
  class={cn(messageThreadBranchesClassName, className)}
  {...restProps}
/>
