<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    MessageThread as MessageThreadPrimitive,
    type MessageThreadTimeProps,
  } from '@hamur/ui-svelte/message-thread'
  import { messageThreadTimeClassName } from '../../styles/message-thread.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps,
  }: MessageThreadTimeProps & {
    class?: ClassValue
  } = $props()
</script>

<MessageThreadPrimitive.Time
  bind:ref
  data-slot="message-thread-time"
  class={cn(messageThreadTimeClassName, className)}
  {...restProps}
/>
