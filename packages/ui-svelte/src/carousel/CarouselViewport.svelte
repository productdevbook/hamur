<script lang="ts">
  import { getCarouselPrehydrationScript } from '@hamur/ui-dom'
  import { useCSPContext } from '../internals/csp.svelte'
  import { useIsHydrating } from '../internals/internals.svelte'
  import Part from '../internals/Part.svelte'
  import { usePart, useInstance, useSelect } from '../internals/primitive.svelte'
  import type { CarouselViewportProps } from './types'

  let {
    renderBeforeHydration,
    ref = $bindable(null),
    ...rest
  }: CarouselViewportProps & { ref?: HTMLDivElement | null | undefined } = $props()
  const uid = $props.id()
  const hydrating = useIsHydrating(uid)
  const instance = useInstance('carousel')!
  const csp = useCSPContext()
  const part = usePart('carousel', 'viewport', () => ({ renderBeforeHydration }), () => rest, {
    ref: (node) => (ref = node as typeof ref),
  })
  const script = useSelect(instance, (state, options) =>
    getCarouselPrehydrationScript({
      index: state.value,
      orientation: options.orientation,
      align: options.align,
    }),
  )
  // The server renders the script after the Viewport, which it reads as its previous sibling; it
  // is removed once the Viewport has mounted. The closing tag is split: a literal one would end
  // this script block.
  const markup = $derived(
    hydrating.value && renderBeforeHydration
      ? `<script${csp.nonce ? ` nonce="${csp.nonce}"` : ''}>${script.value}</${'script'}>`
      : undefined,
  )
</script>

<Part {part} tag="div" />{#if markup}{@html markup}{/if}
