<script lang="ts">
  import type { Snippet } from 'svelte'
  import { getOverflowListPrehydrationScript } from '@hamur/ui-dom'
  import { useCSPContext } from '../internals/csp.svelte'
  import { useInstance, useSelect } from '../internals/primitive.svelte'

  let { children }: { children?: Snippet | undefined } = $props()
  const instance = useInstance('overflowList')!
  const csp = useCSPContext()
  const script = useSelect(instance, (state, options) =>
    options.renderBeforeHydration && !state.hydrated
      ? getOverflowListPrehydrationScript({
          collapseFrom: options.collapseFrom,
          maxVisibleItems: options.maxVisibleItems,
        })
      : undefined,
  )
  // The closing tag is split: a literal one would end this script block.
  const markup = $derived(
    script.value === undefined
      ? undefined
      : `<script${csp.nonce ? ` nonce="${csp.nonce}"` : ''}>${script.value}</` + 'script>',
  )
</script>

{@render children?.()}
{#if markup}
  {@html markup}
{/if}
