<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    MessageThread as MessageThreadPrimitive,
    type MessageThreadBodyProps,
  } from '@hamur/ui-svelte/message-thread'
  import { messageThreadBodyClassName } from '../../styles/message-thread.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps,
  }: MessageThreadBodyProps & {
    class?: ClassValue
  } = $props()
</script>

<MessageThreadPrimitive.Body
  bind:ref
  data-slot="message-thread-body"
  class={cn(messageThreadBodyClassName, className)}
  {...restProps}
/>
