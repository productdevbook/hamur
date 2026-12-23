<script lang="ts">
  import { getLogPrehydrationScript } from '@hamur/ui-dom'
  import { useCSPContext } from '../internals/csp.svelte'
  import { useIsHydrating } from '../internals/internals.svelte'
  import Part from '../internals/Part.svelte'
  import { usePart } from '../internals/primitive.svelte'
  import type { LogViewportProps } from './types'

  let {
    renderBeforeHydration,
    ref = $bindable(null),
    ...rest
  }: LogViewportProps & { ref?: HTMLDivElement | null | undefined } = $props()
  const uid = $props.id()
  const hydrating = useIsHydrating(uid)
  const csp = useCSPContext()
  const part = usePart('log', 'viewport', () => ({ renderBeforeHydration }), () => rest, {
    ref: (node) => (ref = node as typeof ref),
  })
  // The server renders the script after the Viewport, which it reads as its previous sibling. The
  // closing tag is split: a literal one would end this script block.
  const markup = $derived(
    hydrating.value && renderBeforeHydration
      ? `<script${csp.nonce ? ` nonce="${csp.nonce}"` : ''}>${getLogPrehydrationScript()}</${'script'}>`
      : undefined,
  )
</script>

<Part {part} tag="div" />{#if markup}{@html markup}{/if}
