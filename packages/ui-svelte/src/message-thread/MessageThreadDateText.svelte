<script lang="ts">
  import type { Snippet } from 'svelte'
  import { messageThreadDate } from '@hamur/ui-dom/message-thread'
  import { useInstance, useSelect } from '../internals/primitive.svelte'

  let {
    children,
    date,
    format,
  }: {
    children?: Snippet | undefined
    date: Date | number
    format?: Intl.DateTimeFormatOptions | undefined
  } = $props()
  const root = useInstance('message-thread')!
  const day = (state: unknown, options: unknown) =>
    messageThreadDate(state, options, { date, format })
  const dateTime = useSelect(root, (state, options) => day(state, options).dateTime)
  const text = useSelect(root, (state, options) => day(state, options).text)
</script>

{#if children}{@render children()}{:else}<time datetime={dateTime.value}>{text.value}</time>{/if}
