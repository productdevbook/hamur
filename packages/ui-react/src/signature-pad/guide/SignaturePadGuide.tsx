'use client'
import type * as React from 'react'
import type { BaseUIComponentProps } from '../../internals/types'
import { usePart } from '../../internals/primitive'
import type { UsePartProps } from '../../internals/primitive'
import { useSignaturePadInstance } from '../utils/signaturePadParts'
import type { SignaturePadRootState } from '../root/SignaturePadRoot'

/**
 * A presentational hint inside the Control, such as a baseline or an "×", hidden from assistive
 * technology. Instructions a reader needs belong in `Field.Description`.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Signature Pad](https://base-ui.com/react/components/signature-pad)
 */
export const SignaturePadGuide = function SignaturePadGuide(
  componentProps: SignaturePadGuide.Props,
) {
  const instance = useSignaturePadInstance()
  return usePart(instance, 'guide', componentProps as unknown as UsePartProps, 'div')
} as unknown as React.ForwardRefExoticComponent<
  Omit<SignaturePadGuide.Props, 'ref'> & React.RefAttributes<HTMLDivElement>
>

export interface SignaturePadGuideState extends SignaturePadRootState {}

export interface SignaturePadGuideProps extends BaseUIComponentProps<
  'div',
  SignaturePadGuideState
> {}

export namespace SignaturePadGuide {
  export type State = SignaturePadGuideState
  export type Props = SignaturePadGuideProps
}
