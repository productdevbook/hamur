<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    MessageThread as MessageThreadPrimitive,
    type MessageThreadMessageProps,
  } from '@hamur/ui-svelte/message-thread'
  import { messageThreadMessageClassName } from '../../styles/message-thread.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps,
  }: MessageThreadMessageProps & {
    class?: ClassValue
  } = $props()
</script>

<MessageThreadPrimitive.Message
  bind:ref
  data-slot="message-thread-message"
  class={cn(messageThreadMessageClassName, className)}
  {...restProps}
/>
