'use client'
import type * as React from 'react'
import { createSignaturePadButton } from '../utils/signaturePadParts'
import type { SignaturePadButtonProps, SignaturePadButtonState } from '../utils/signaturePadParts'

/**
 * Clears the strokes, as one step Undo can take back.
 * Named "Clear" and the Field label; `aria-disabled` while there is nothing to do.
 * Renders a `<button>` element.
 *
 * Documentation: [Base UI Signature Pad](https://base-ui.com/react/components/signature-pad)
 */
export const SignaturePadClear = createSignaturePadButton(
  'clear',
) as unknown as React.ForwardRefExoticComponent<
  Omit<SignaturePadClear.Props, 'ref'> & React.RefAttributes<HTMLButtonElement>
>

export interface SignaturePadClearState extends SignaturePadButtonState {}

export interface SignaturePadClearProps extends SignaturePadButtonProps {}

export namespace SignaturePadClear {
  export type State = SignaturePadClearState
  export type Props = SignaturePadClearProps
}
