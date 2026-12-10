import type { JSX } from '@solidjs/web'
import { SignaturePadButton } from './SignaturePadButton'
import type { SignaturePadButtonProps, SignaturePadButtonState } from './SignaturePadButton'

/**
 * Takes back the last stroke, Clear or Redo.
 * Named "Undo" and the Field label; `aria-disabled` while there is nothing to do.
 * Renders a `<button>` element.
 *
 * Documentation: [Base UI Signature Pad](https://base-ui.com/react/components/signature-pad)
 */
export function SignaturePadUndo(props: SignaturePadUndoProps): JSX.Element {
  return SignaturePadButton('undo', props)
}

export interface SignaturePadUndoState extends SignaturePadButtonState {}

export interface SignaturePadUndoProps extends SignaturePadButtonProps {}

export namespace SignaturePadUndo {
  export type State = SignaturePadUndoState
  export type Props = SignaturePadUndoProps
}
