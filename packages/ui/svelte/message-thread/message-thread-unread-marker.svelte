<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    MessageThread as MessageThreadPrimitive,
    type MessageThreadUnreadMarkerProps,
  } from '@hamur/ui-svelte/message-thread'
  import { messageThreadUnreadMarkerClassName } from '../../styles/message-thread.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps,
  }: MessageThreadUnreadMarkerProps & {
    class?: ClassValue
  } = $props()
</script>

<MessageThreadPrimitive.UnreadMarker
  bind:ref
  data-slot="message-thread-unread-marker"
  class={cn(messageThreadUnreadMarkerClassName, className)}
  {...restProps}
/>
