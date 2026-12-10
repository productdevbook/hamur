'use client'
import type * as React from 'react'
import { createSignaturePadButton } from '../utils/signaturePadParts'
import type { SignaturePadButtonProps, SignaturePadButtonState } from '../utils/signaturePadParts'

/**
 * Puts back the step Undo took back.
 * Named "Redo" and the Field label; `aria-disabled` while there is nothing to do.
 * Renders a `<button>` element.
 *
 * Documentation: [Base UI Signature Pad](https://base-ui.com/react/components/signature-pad)
 */
export const SignaturePadRedo = createSignaturePadButton(
  'redo',
) as unknown as React.ForwardRefExoticComponent<
  Omit<SignaturePadRedo.Props, 'ref'> & React.RefAttributes<HTMLButtonElement>
>

export interface SignaturePadRedoState extends SignaturePadButtonState {}

export interface SignaturePadRedoProps extends SignaturePadButtonProps {}

export namespace SignaturePadRedo {
  export type State = SignaturePadRedoState
  export type Props = SignaturePadRedoProps
}
