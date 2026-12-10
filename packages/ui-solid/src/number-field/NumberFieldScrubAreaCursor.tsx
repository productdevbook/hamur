import { createEffect, createMemo, merge, onCleanup } from 'solid-js'
import type { JSX } from '@solidjs/web'
import { platform } from '@hamur/ui-utils/platform'
import { ownerDocument } from '@hamur/ui-utils/owner'
import { shouldRenderScrubCursor } from '@hamur/ui-core'
import { numberFieldPrimitive, numberFieldTags } from '@hamur/ui-dom/number-field'
import type { PartProps } from '../internals/Element'
import { usePart, useRootInstance } from '../internals/primitive'
import { useNumberFieldScrubAreaContext } from './context'
import type { NumberFieldRootState } from './context'

/**
 * A custom element to display instead of the native cursor while using the scrub area.
 * Renders a `<span>` element.
 *
 * This component uses the pointer lock API to keep the cursor in the bounds of the window. It is
 * not rendered on Safari, whose pointer lock does not support a custom cursor, nor on touch
 * input.
 *
 * Documentation: [Base UI Number Field](https://base-ui.com/react/components/number-field)
 */
export function NumberFieldScrubAreaCursor(props: NumberFieldScrubAreaCursorProps): JSX.Element {
  const instance = useRootInstance(numberFieldPrimitive, 'NumberField')
  const scrubArea = useNumberFieldScrubAreaContext()
  const shouldRender = createMemo(() =>
    shouldRenderScrubCursor({
      isScrubbing: scrubArea.isScrubbing,
      isWebKit: platform.engine.webkit,
      isTouchInput: scrubArea.isTouchInput,
      isPointerLockDenied: scrubArea.isPointerLockDenied,
    }),
  )

  // The cursor renders in place, then moves to the body of its document (React portals it there),
  // so the scrub area's clipping and transforms do not apply to it. Solid's `Portal` mounts later
  // than the scrubbing state applies, and the controller reads the cursor right after. The move
  // waits for the effect: a ref runs before Solid inserts the element, which would move it back.
  let node: HTMLElement | null = null
  const setCursor = (element: HTMLElement | null) => {
    scrubArea.scrubAreaCursorRef.current = element
    node = element
  }
  createEffect(shouldRender, (rendered) => {
    if (rendered) {
      const body = node && ownerDocument(node).body
      if (body && node!.parentNode !== body) body.appendChild(node!)
    } else {
      // Solid does not call a ref with `null`, and the node was moved out of the place Solid put
      // it in: remove it here.
      node?.remove()
      node = null
      scrubArea.scrubAreaCursorRef.current = null
    }
  })
  onCleanup(() => node?.remove())

  return createMemo(() =>
    shouldRender()
      ? usePart(
          instance,
          'scrubAreaCursor',
          merge(props, {
            get ref() {
              return [props.ref, setCursor]
            },
          }) as never,
          numberFieldTags.scrubAreaCursor,
        )
      : null,
  ) as unknown as JSX.Element
}

export interface NumberFieldScrubAreaCursorState extends NumberFieldRootState {}

export interface NumberFieldScrubAreaCursorProps
  extends
    PartProps<NumberFieldScrubAreaCursorState>,
    Omit<JSX.HTMLAttributes<HTMLSpanElement>, 'class' | 'style' | 'ref' | 'children'> {}

export namespace NumberFieldScrubAreaCursor {
  export type State = NumberFieldScrubAreaCursorState
  export type Props = NumberFieldScrubAreaCursorProps
}
