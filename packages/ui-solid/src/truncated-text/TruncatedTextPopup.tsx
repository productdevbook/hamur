import { createComponent, merge } from 'solid-js'
import type { JSX } from '@solidjs/web'
import { getTruncatedTextPopupText, truncatedTextPrimitive } from '@hamur/ui-dom/truncated-text'
import { useRootInstance, useSelect } from '../internals/primitive'
import type { PartProps } from '../internals/primitive-popup'
import { parts } from './TruncatedTextRoot'

export interface TruncatedTextPopupState {
  open: boolean
  side: string
  align: string
  transitionStatus: 'starting' | 'ending' | undefined
  instant: 'delay' | 'dismiss' | 'focus' | undefined
}

export interface TruncatedTextPopupProps extends PartProps<TruncatedTextPopupState> {
  [attribute: string]: any
}

/**
 * A container for the whole string, which it shows when it has no children. Hidden from
 * assistive technology, which reads the whole string in the Text.
 * Renders a `<div>` element.
 */
export function TruncatedTextPopup(props: TruncatedTextPopupProps): JSX.Element {
  const instance = useRootInstance(truncatedTextPrimitive, 'TruncatedText')
  const text = useSelect(instance, getTruncatedTextPopupText)
  return createComponent(
    parts.Popup,
    merge(props, {
      get children() {
        const own = props.children as JSX.Element
        return own === undefined ? text() : own
      },
    }) as never,
  )
}
