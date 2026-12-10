'use client'
import * as React from 'react'
import { getSignaturePadPaths, getSignaturePadValue } from '@hamur/ui-dom/signature-pad'
import type { SignaturePadView } from '@hamur/ui-dom/signature-pad'
import type { BaseUIComponentProps } from '../../internals/types'
import { usePart, useSelect } from '../../internals/primitive'
import type { UsePartProps } from '../../internals/primitive'
import { useSignaturePadInstance } from '../utils/signaturePadParts'
import type { SignaturePadRootState } from '../root/SignaturePadRoot'

const selectRevision = (state: SignaturePadView) => state.revision

/**
 * The ink: one `path` per stroke, filled with `currentColor`, the stroke in progress last with
 * `data-drawing`. Place it inside the Control.
 * Renders an `<svg>` element.
 *
 * Documentation: [Base UI Signature Pad](https://base-ui.com/react/components/signature-pad)
 */
export const SignaturePadStrokes = function SignaturePadStrokes(
  componentProps: SignaturePadStrokes.Props,
) {
  const instance = useSignaturePadInstance()
  useSelect(instance, selectRevision)
  useSelect(instance, getSignaturePadValue)
  const { paths, drawing } = getSignaturePadPaths(instance)
  const children = (
    <React.Fragment>
      {paths.map((d, index) => (
        <path key={index} fill="currentColor" d={d} />
      ))}
      {drawing != null ? <path fill="currentColor" d={drawing} data-drawing="" /> : null}
    </React.Fragment>
  )
  return usePart(instance, 'strokes', { ...componentProps, children } as UsePartProps, 'svg')
} as unknown as React.ForwardRefExoticComponent<
  Omit<SignaturePadStrokes.Props, 'ref'> & React.RefAttributes<SVGSVGElement>
>

export interface SignaturePadStrokesState extends SignaturePadRootState {}

export interface SignaturePadStrokesProps extends BaseUIComponentProps<
  'svg',
  SignaturePadStrokesState
> {}

export namespace SignaturePadStrokes {
  export type State = SignaturePadStrokesState
  export type Props = SignaturePadStrokesProps
}
