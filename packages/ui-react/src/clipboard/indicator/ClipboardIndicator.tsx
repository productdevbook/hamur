'use client'
import type * as React from 'react'
import type { BaseUIComponentProps } from '../../internals/types'
import { clipboardParts } from '../root/ClipboardRoot'
import type { ClipboardRootState } from '../root/ClipboardRoot'

/**
 * The Trigger's icon or text for each status, hidden from assistive technology: the status region
 * says the result. Pick its content from the state with `render` or `className`, or with CSS on
 * the data attributes.
 * Renders a `<span>` element.
 *
 * Documentation: [Base UI Clipboard](https://base-ui.com/react/components/clipboard)
 */
export const ClipboardIndicator = clipboardParts.Indicator as React.FC<ClipboardIndicator.Props>

export interface ClipboardIndicatorState extends ClipboardRootState {}

export interface ClipboardIndicatorProps extends BaseUIComponentProps<
  'span',
  ClipboardIndicatorState
> {}

export namespace ClipboardIndicator {
  export type State = ClipboardIndicatorState
  export type Props = ClipboardIndicatorProps
}
