<script lang="ts">
  import type { Snippet } from 'svelte'
  import { messageThreadTime } from '@hamur/ui-dom/message-thread'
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
  const text = useSelect(
    root,
    (state, options) => messageThreadTime(state, options, { date, format }).text,
  )
</script>

{#if children}{@render children()}{:else}{text.value}{/if}
