<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    MessageThread as MessageThreadPrimitive,
    type MessageThreadStatusProps,
  } from '@hamur/ui-svelte/message-thread'
  import { messageThreadStatusClassName } from '../../styles/message-thread.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps,
  }: MessageThreadStatusProps & {
    class?: ClassValue
  } = $props()
</script>

<MessageThreadPrimitive.Status
  bind:ref
  data-slot="message-thread-status"
  class={cn(messageThreadStatusClassName, className)}
  {...restProps}
/>
