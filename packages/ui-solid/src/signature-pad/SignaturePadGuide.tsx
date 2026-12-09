import type { JSX } from '@solidjs/web'
import { signaturePadTags } from '@hamur/ui-dom/signature-pad'
import type { PartProps } from '../internals/Element'
import { usePart } from '../internals/primitive'
import type { UsePartProps } from '../internals/primitive'
import { useSignaturePadInstance } from './SignaturePadButton'
import type { SignaturePadRootState } from './SignaturePadRoot'

/**
 * A presentational hint inside the Control, such as a baseline or an "×", hidden from assistive
 * technology. Instructions a reader needs belong in `Field.Description`.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Signature Pad](https://base-ui.com/react/components/signature-pad)
 */
export function SignaturePadGuide(props: SignaturePadGuideProps): JSX.Element {
  return usePart(useSignaturePadInstance(), 'guide', props as UsePartProps, signaturePadTags.guide)
}

export interface SignaturePadGuideState extends SignaturePadRootState {}

export interface SignaturePadGuideProps
  extends
    PartProps<SignaturePadGuideState>,
    Omit<JSX.HTMLAttributes<HTMLDivElement>, 'class' | 'style' | 'ref' | 'children'> {}

export namespace SignaturePadGuide {
  export type State = SignaturePadGuideState
  export type Props = SignaturePadGuideProps
}
