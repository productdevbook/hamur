import type { JSX } from '@solidjs/web'
import { SignaturePadButton } from './SignaturePadButton'
import type { SignaturePadButtonProps, SignaturePadButtonState } from './SignaturePadButton'

/**
 * Clears the strokes, as one step Undo can take back.
 * Named "Clear" and the Field label; `aria-disabled` while there is nothing to do.
 * Renders a `<button>` element.
 *
 * Documentation: [Base UI Signature Pad](https://base-ui.com/react/components/signature-pad)
 */
export function SignaturePadClear(props: SignaturePadClearProps): JSX.Element {
  return SignaturePadButton('clear', props)
}

export interface SignaturePadClearState extends SignaturePadButtonState {}

export interface SignaturePadClearProps extends SignaturePadButtonProps {}

export namespace SignaturePadClear {
  export type State = SignaturePadClearState
  export type Props = SignaturePadClearProps
}
