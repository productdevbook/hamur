<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    MessageThread as MessageThreadPrimitive,
    type MessageThreadRootProps,
  } from '@hamur/ui-svelte/message-thread'
  import { messageThreadClassName } from '../../styles/message-thread.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps,
  }: MessageThreadRootProps & {
    class?: ClassValue
  } = $props()
</script>

<MessageThreadPrimitive.Root
  bind:ref
  data-slot="message-thread"
  class={cn(messageThreadClassName, className)}
  {...restProps}
/>
