<script lang="ts">
  import { getMessageThreadPrehydrationScript } from '@hamur/ui-dom/message-thread-prehydration'
  import { useCSPContext } from '../internals/csp.svelte'
  import { useIsHydrating } from '../internals/internals.svelte'
  import Part from '../internals/Part.svelte'
  import { useInstance, usePart, useSelect } from '../internals/primitive.svelte'
  import type { MessageThreadViewportProps } from './types'

  let {
    renderBeforeHydration,
    ref = $bindable(null),
    ...rest
  }: MessageThreadViewportProps & { ref?: HTMLDivElement | null | undefined } = $props()
  const uid = $props.id()
  const hydrating = useIsHydrating(uid)
  const csp = useCSPContext()
  const part = usePart('message-thread', 'viewport', () => ({ renderBeforeHydration }), () => rest, {
    ref: (node) => (ref = node as typeof ref),
  })
  const position = useSelect(
    useInstance('message-thread')!,
    (_, options) => options.initialPosition as 'unread' | 'end',
  )
  // The server renders the script after the Viewport, which it reads as its previous sibling. The
  // closing tag is split: a literal one would end this script block.
  const markup = $derived(
    hydrating.value && renderBeforeHydration
      ? `<script${csp.nonce ? ` nonce="${csp.nonce}"` : ''}>${getMessageThreadPrehydrationScript(position.value)}</${'script'}>`
      : undefined,
  )
</script>

<Part {part} tag="div" />{#if markup}{@html markup}{/if}
