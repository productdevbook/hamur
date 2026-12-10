'use client'
import * as React from 'react'
import { getSignaturePadControlText } from '@hamur/ui-dom/signature-pad'
import type { SignaturePadOptions } from '@hamur/ui-dom/signature-pad'
import type { AnyInstance } from '@hamur/ui-core/primitive/index'
import type { BaseUIComponentProps } from '../../internals/types'
import { usePart, useSelect } from '../../internals/primitive'
import type { UsePartProps } from '../../internals/primitive'
import { useSignaturePadInstance } from '../utils/signaturePadParts'
import type { SignaturePadRootState } from '../root/SignaturePadRoot'

function StateText(props: { instance: AnyInstance; children: string }) {
  return usePart(props.instance, 'stateText', { children: props.children }, 'span')
}

/**
 * The surface drawn on: an `application` named by the Field label and described by its state
 * ("Empty" or "Signed"), the Field description and the error. Holds the Strokes and the Guide.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Signature Pad](https://base-ui.com/react/components/signature-pad)
 */
export const SignaturePadControl = function SignaturePadControl(
  componentProps: SignaturePadControl.Props,
) {
  const instance = useSignaturePadInstance()
  const text = useSelect(instance, getSignaturePadControlText)
  const children = (instance.options as SignaturePadOptions).outside ? (
    componentProps.children
  ) : (
    <React.Fragment>
      {componentProps.children}
      <StateText instance={instance}>{text}</StateText>
    </React.Fragment>
  )
  return usePart(instance, 'control', { ...componentProps, children } as UsePartProps, 'div')
} as unknown as React.ForwardRefExoticComponent<
  Omit<SignaturePadControl.Props, 'ref'> & React.RefAttributes<HTMLDivElement>
>

export interface SignaturePadControlState extends SignaturePadRootState {}

export interface SignaturePadControlProps extends BaseUIComponentProps<
  'div',
  SignaturePadControlState
> {}

export namespace SignaturePadControl {
  export type State = SignaturePadControlState
  export type Props = SignaturePadControlProps
}
