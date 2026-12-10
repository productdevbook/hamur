'use client'
import * as ReactDOM from 'react-dom'
import { platform } from '@hamur/ui-utils/platform'
import { ownerDocument } from '@hamur/ui-utils/owner'
import { shouldRenderScrubCursor } from '@hamur/ui-core'
import { numberFieldPrimitive, numberFieldTags } from '@hamur/ui-dom/number-field'
import { instanceContext, usePart, useRootInstance } from '../../internals/primitive'
import type { BaseUIComponentProps } from '../../internals/types'
import type { NumberFieldRootState } from '../root/NumberFieldRoot'
import { useNumberFieldScrubAreaContext } from '../scrub-area/NumberFieldScrubAreaContext'

/**
 * A custom element to display instead of the native cursor while using the scrub area.
 * Renders a `<span>` element.
 *
 * This component uses the [Pointer Lock API](https://developer.mozilla.org/en-US/docs/Web/API/Pointer_Lock_API), which may prompt the browser to display a related notification. It is disabled
 * in Safari to avoid a layout shift that this notification causes there.
 *
 * Documentation: [Base UI Number Field](https://base-ui.com/react/components/number-field)
 */
export function NumberFieldScrubAreaCursor(componentProps: NumberFieldScrubAreaCursor.Props) {
  const instance = useRootInstance(instanceContext(numberFieldPrimitive), 'NumberField')
  const { isScrubbing, isTouchInput, isPointerLockDenied, scrubAreaCursorRef } =
    useNumberFieldScrubAreaContext()
  const element = usePart(
    instance,
    'scrubAreaCursor',
    { ...componentProps, ref: [componentProps.ref, scrubAreaCursorRef] },
    numberFieldTags.scrubAreaCursor,
  )
  const shown = shouldRenderScrubCursor({
    isScrubbing,
    isWebKit: platform.engine.webkit,
    isTouchInput,
    isPointerLockDenied,
  })
  const controlElement = (instance.state as { controlElement?: Element }).controlElement
  return shown && element
    ? ReactDOM.createPortal(element, ownerDocument(controlElement ?? null).body)
    : null
}

export interface NumberFieldScrubAreaCursorState extends NumberFieldRootState {}

export interface NumberFieldScrubAreaCursorProps extends BaseUIComponentProps<
  'span',
  NumberFieldScrubAreaCursorState
> {}

export namespace NumberFieldScrubAreaCursor {
  export type State = NumberFieldScrubAreaCursorState
  export type Props = NumberFieldScrubAreaCursorProps
}
