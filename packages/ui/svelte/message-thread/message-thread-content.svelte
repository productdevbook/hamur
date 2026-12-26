<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    MessageThread as MessageThreadPrimitive,
    type MessageThreadContentProps,
  } from '@hamur/ui-svelte/message-thread'
  import { messageThreadContentClassName } from '../../styles/message-thread.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps,
  }: MessageThreadContentProps & {
    class?: ClassValue
  } = $props()
</script>

<MessageThreadPrimitive.Content
  bind:ref
  data-slot="message-thread-content"
  class={cn(messageThreadContentClassName, className)}
  {...restProps}
/>
