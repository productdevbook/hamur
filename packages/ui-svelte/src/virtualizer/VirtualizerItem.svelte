<script lang="ts">
  import type { Snippet } from 'svelte'
  import type { VirtualizerItemChannel } from '@hamur/ui-dom'
  import { setVirtualizerItem, toSvelteItemProps } from './context.svelte'

  let {
    template,
    item,
    channel,
  }: {
    template: Snippet<[any, number, Record<string | symbol, any>]>
    item: unknown
    channel: VirtualizerItemChannel
  } = $props()

  setVirtualizerItem(() => channel)
</script>

{@render template(item, channel.index, toSvelteItemProps(channel.props))}
