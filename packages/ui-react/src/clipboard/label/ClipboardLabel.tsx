'use client'
import type * as React from 'react'
import type { BaseUIComponentProps } from '../../internals/types'
import { clipboardParts } from '../root/ClipboardRoot'
import type { ClipboardRootState } from '../root/ClipboardRoot'

/**
 * Names the Input and, with its own text, the Trigger.
 * Renders a `<label>` element.
 *
 * Documentation: [Base UI Clipboard](https://base-ui.com/react/components/clipboard)
 */
export const ClipboardLabel = clipboardParts.Label as React.FC<ClipboardLabel.Props>

export interface ClipboardLabelState extends ClipboardRootState {}

export interface ClipboardLabelProps extends BaseUIComponentProps<'label', ClipboardLabelState> {}

export namespace ClipboardLabel {
  export type State = ClipboardLabelState
  export type Props = ClipboardLabelProps
}
