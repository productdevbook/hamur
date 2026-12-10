import type { JSX } from '@solidjs/web'
import { SignaturePadButton } from './SignaturePadButton'
import type { SignaturePadButtonProps, SignaturePadButtonState } from './SignaturePadButton'

/**
 * Puts back the step Undo took back.
 * Named "Redo" and the Field label; `aria-disabled` while there is nothing to do.
 * Renders a `<button>` element.
 *
 * Documentation: [Base UI Signature Pad](https://base-ui.com/react/components/signature-pad)
 */
export function SignaturePadRedo(props: SignaturePadRedoProps): JSX.Element {
  return SignaturePadButton('redo', props)
}

export interface SignaturePadRedoState extends SignaturePadButtonState {}

export interface SignaturePadRedoProps extends SignaturePadButtonProps {}

export namespace SignaturePadRedo {
  export type State = SignaturePadRedoState
  export type Props = SignaturePadRedoProps
}
