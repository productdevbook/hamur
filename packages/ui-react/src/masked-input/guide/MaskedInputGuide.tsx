'use client'
import * as React from 'react'
import { maskedInputModel, maskedInputPrimitive, maskedInputTags } from '@hamur/ui-dom/masked-input'
import type { BaseUIComponentProps } from '../../internals/types'
import { instanceContext, usePart, useRootInstance, useSelect } from '../../internals/primitive'
import type { MaskedInputRootState } from '../root/MaskedInputRoot'

const RootContext = instanceContext(maskedInputPrimitive)
const HIDDEN_STYLE: React.CSSProperties = { visibility: 'hidden' }
const typedOf = (state: any, options: any) => maskedInputModel(state, options).guide.typed
const remainingOf = (state: any, options: any) => maskedInputModel(state, options).guide.remaining

/**
 * A template of the mask drawn behind or over the input: the typed text, kept invisible so it
 * only takes its width, then the rest of the template with each empty slot drawn as
 * `placeholderChar`. Hidden from assistive technology.
 * Renders a `<span>` element.
 *
 * Documentation: [Base UI Masked Input](https://base-ui.com/react/components/masked-input)
 */
export const MaskedInputGuide = function MaskedInputGuide(props: MaskedInputGuide.Props) {
  const instance = useRootInstance(RootContext, 'MaskedInput')
  const typed = useSelect(instance, typedOf)
  const remaining = useSelect(instance, remainingOf)
  const children =
    props.children === undefined ? (
      <React.Fragment>
        <span data-typed="" style={HIDDEN_STYLE}>
          {typed}
        </span>
        <span data-remaining="">{remaining}</span>
      </React.Fragment>
    ) : (
      props.children
    )
  return usePart(instance, 'guide', { ...props, children }, maskedInputTags.guide)
} as unknown as React.ForwardRefExoticComponent<
  Omit<MaskedInputGuide.Props, 'ref'> & React.RefAttributes<HTMLSpanElement>
>

export interface MaskedInputGuideState extends MaskedInputRootState {
  /**
   * The text the input shows.
   */
  typed: string
  /**
   * The rest of the template, each empty slot drawn as `placeholderChar`.
   */
  remaining: string
}

export interface MaskedInputGuideProps extends BaseUIComponentProps<
  'span',
  MaskedInputGuideState
> {}

export namespace MaskedInputGuide {
  export type State = MaskedInputGuideState
  export type Props = MaskedInputGuideProps
}
