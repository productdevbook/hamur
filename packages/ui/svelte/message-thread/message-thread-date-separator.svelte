<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    MessageThread as MessageThreadPrimitive,
    type MessageThreadDateSeparatorProps,
  } from '@hamur/ui-svelte/message-thread'
  import { messageThreadDateSeparatorClassName } from '../../styles/message-thread.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps,
  }: MessageThreadDateSeparatorProps & {
    class?: ClassValue
  } = $props()
</script>

<MessageThreadPrimitive.DateSeparator
  bind:ref
  data-slot="message-thread-date-separator"
  class={cn(messageThreadDateSeparatorClassName, className)}
  {...restProps}
/>
