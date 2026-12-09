<script lang="ts">
  import { tabsIndicatorPrehydrationScript } from '@hamur/ui-dom'
  import { useCSPContext } from '../internals/csp.svelte'
  import { useIsHydrating } from '../internals/internals.svelte'
  import Part from '../internals/Part.svelte'
  import { usePart } from '../internals/primitive.svelte'
  import { requireTabsList } from './tabsParts.svelte'
  import type { TabsIndicatorProps } from './types'

  let { ref = $bindable(null), renderBeforeHydration, ...rest }: TabsIndicatorProps = $props()
  const uid = $props.id()
  // The pre-hydration script renders on the server and stays through the hydration, after the
  // indicator, which it reads as its previous sibling.
  const hydrating = useIsHydrating(uid)
  const csp = useCSPContext()
  requireTabsList()
  const part = usePart('tabs', 'indicator', () => ({ renderBeforeHydration }), () => rest, {
    ref: (node) => (ref = node),
  })
  const script = $derived(
    hydrating.value && renderBeforeHydration
      ? `<script${csp.nonce ? ` nonce="${csp.nonce}"` : ''}>${tabsIndicatorPrehydrationScript}</` +
        'script>'
      : undefined,
  )
</script>

<Part {part} tag="span" />
{#if part.present && script}
  {@html script}
{/if}
