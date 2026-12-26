<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    MessageThread as MessageThreadPrimitive,
    type MessageThreadViewportProps,
  } from '@hamur/ui-svelte/message-thread'
  import { messageThreadViewportClassName } from '../../styles/message-thread.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps,
  }: MessageThreadViewportProps & {
    ref?: HTMLDivElement | null
    class?: ClassValue
  } = $props()
</script>

<MessageThreadPrimitive.Viewport
  bind:ref
  data-slot="message-thread-viewport"
  class={cn(messageThreadViewportClassName, className)}
  {...restProps}
/>
