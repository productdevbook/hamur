<script lang="ts">
  import { ownerDocument } from '@hamur/ui-utils/owner'
  import { platform } from '@hamur/ui-utils/platform'
  import { shouldRenderScrubCursor } from '@hamur/ui-core'
  import Part from '../internals/Part.svelte'
  import { usePart } from '../internals/primitive.svelte'
  import { useNumberFieldScrubAreaContext } from './context'
  import type { NumberFieldScrubAreaCursorProps } from './types'

  let { ref = $bindable(null), ...rest }: NumberFieldScrubAreaCursorProps = $props()

  const scrubArea = useNumberFieldScrubAreaContext()
  const shown = $derived(
    shouldRenderScrubCursor({
      isScrubbing: scrubArea.isScrubbing,
      isWebKit: platform.engine.webkit,
      isTouchInput: scrubArea.isTouchInput,
      isPointerLockDenied: scrubArea.isPointerLockDenied,
    }),
  )

  // The cursor renders in place, then moves to the body of its document (React portals it there),
  // so the scrub area's clipping and transforms do not apply to it.
  let cursorNode: HTMLElement | null = null
  function setCursor(element: HTMLElement | null) {
    scrubArea.scrubAreaCursorRef.current = element
    if (!element) {
      // The block that rendered the cursor removes the nodes it knows of; this one was moved.
      cursorNode?.remove()
    }
    cursorNode = element
    if (element) {
      const body = ownerDocument(element).body
      if (element.parentNode !== body) body.appendChild(element)
    }
  }

  const part = usePart('number-field', 'scrubAreaCursor', () => ({}), () => rest, {
    ref: (node) => {
      ref = node
      setCursor(node)
    },
  })
</script>

{#if shown}<Part {part} tag="span" />{/if}
