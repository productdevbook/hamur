'use client'
import type * as React from 'react'
import { createSignaturePadButton } from '../utils/signaturePadParts'
import type { SignaturePadButtonProps, SignaturePadButtonState } from '../utils/signaturePadParts'

/**
 * Takes back the last stroke, Clear or Redo.
 * Named "Undo" and the Field label; `aria-disabled` while there is nothing to do.
 * Renders a `<button>` element.
 *
 * Documentation: [Base UI Signature Pad](https://base-ui.com/react/components/signature-pad)
 */
export const SignaturePadUndo = createSignaturePadButton(
  'undo',
) as unknown as React.ForwardRefExoticComponent<
  Omit<SignaturePadUndo.Props, 'ref'> & React.RefAttributes<HTMLButtonElement>
>

export interface SignaturePadUndoState extends SignaturePadButtonState {}

export interface SignaturePadUndoProps extends SignaturePadButtonProps {}

export namespace SignaturePadUndo {
  export type State = SignaturePadUndoState
  export type Props = SignaturePadUndoProps
}
