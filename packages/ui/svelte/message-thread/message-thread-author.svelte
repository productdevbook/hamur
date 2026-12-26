<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    MessageThread as MessageThreadPrimitive,
    type MessageThreadAuthorProps,
  } from '@hamur/ui-svelte/message-thread'
  import { messageThreadAuthorClassName } from '../../styles/message-thread.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps,
  }: MessageThreadAuthorProps & {
    class?: ClassValue
  } = $props()
</script>

<MessageThreadPrimitive.Author
  bind:ref
  data-slot="message-thread-author"
  class={cn(messageThreadAuthorClassName, className)}
  {...restProps}
/>
