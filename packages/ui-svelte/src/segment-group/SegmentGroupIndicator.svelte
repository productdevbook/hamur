<script lang="ts">
  import { segmentGroupIndicatorPrehydrationScript } from '@hamur/ui-dom/segment-group-prehydration'
  import { useCSPContext } from '../internals/csp.svelte'
  import { useIsHydrating } from '../internals/internals.svelte'
  import Part from '../internals/Part.svelte'
  import { usePart } from '../internals/primitive.svelte'
  import type { SegmentGroupIndicatorProps } from './types'

  /**
   * A visual indicator that can be styled to match the position of the checked segment. Renders a
   * `<span>`, and, with `renderBeforeHydration`, the script that positions it before hydration.
   */
  let {
    renderBeforeHydration,
    ref = $bindable(null),
    ...rest
  }: SegmentGroupIndicatorProps & { ref?: HTMLElementTagNameMap['span'] | null | undefined } = $props()
  const uid = $props.id()
  const hydrating = useIsHydrating(uid)
  const csp = useCSPContext()
  const part = usePart('segment-group', 'indicator', () => ({ renderBeforeHydration }), () => rest, {
    ref: (node) => (ref = node as typeof ref),
  })
  const script = $derived(
    hydrating.value && renderBeforeHydration
      ? `<script${csp.nonce ? ` nonce="${csp.nonce}"` : ''}>${segmentGroupIndicatorPrehydrationScript}</` +
        'script>'
      : undefined,
  )
</script>

<Part {part} tag="span" />{#if part.present && script}{@html script}{/if}
