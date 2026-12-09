'use client'
import type * as React from 'react'
import type { BaseUIComponentProps } from '../../internals/types'
import { clipboardParts } from '../root/ClipboardRoot'
import type { ClipboardRootState } from '../root/ClipboardRoot'

/**
 * A read-only text field holding the value, selected on focus so it can be copied by hand.
 * A copy from it counts as `copied`. Stays focusable while the component is disabled.
 * Renders an `<input>` element.
 *
 * Documentation: [Base UI Clipboard](https://base-ui.com/react/components/clipboard)
 */
export const ClipboardInput = clipboardParts.Input as React.FC<ClipboardInput.Props>

export interface ClipboardInputState extends ClipboardRootState {}

export interface ClipboardInputProps extends Omit<
  BaseUIComponentProps<'input', ClipboardInputState>,
  'value' | 'defaultValue' | 'type'
> {}

export namespace ClipboardInput {
  export type State = ClipboardInputState
  export type Props = ClipboardInputProps
}
