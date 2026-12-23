<script lang="ts">
  import { getSectionNavPrehydrationScript } from '@hamur/ui-dom'
  import type { SectionNavOptions } from '@hamur/ui-dom/section-nav'
  import { useCSPContext } from '../internals/csp.svelte'
  import { useIsHydrating } from '../internals/internals.svelte'
  import Part from '../internals/Part.svelte'
  import { useInstance, usePart } from '../internals/primitive.svelte'
  import type { SectionNavIndicatorProps } from './types'

  /**
   * A bar or a pill placed over the active Link. Renders an `<li>`, and, with
   * `renderBeforeHydration`, the script that places it before hydration.
   */
  let {
    renderBeforeHydration,
    ref = $bindable(null),
    ...rest
  }: SectionNavIndicatorProps & { ref?: HTMLElementTagNameMap['li'] | null | undefined } = $props()
  const uid = $props.id()
  const hydrating = useIsHydrating(uid)
  const csp = useCSPContext()
  const part = usePart('section-nav', 'indicator', () => ({ renderBeforeHydration }), () => rest, {
    ref: (node) => (ref = node as typeof ref),
  })
  const instance = useInstance('section-nav')
  const script = $derived.by(() => {
    if (!hydrating.value || !renderBeforeHydration) return undefined
    const { scrollActiveIntoView } = instance!.options as unknown as SectionNavOptions
    const body = getSectionNavPrehydrationScript({ scrollActiveIntoView })
    return `<script${csp.nonce ? ` nonce="${csp.nonce}"` : ''}>${body}</` + 'script>'
  })
</script>

<Part {part} tag="li" />{#if part.present && script}{@html script}{/if}
