'use client'
import type * as React from 'react'
import { visuallyHiddenPrimitive, visuallyHiddenTags } from '@hamur/ui-core/visually-hidden'
import { createParts } from '../internals/primitive'
import type { BaseUIComponentProps } from '../internals/types'

export const VisuallyHidden = createParts(visuallyHiddenPrimitive, visuallyHiddenTags)
  .Root as unknown as React.ForwardRefExoticComponent<VisuallyHidden.Props>

export interface VisuallyHiddenState {}

export interface VisuallyHiddenProps extends BaseUIComponentProps<'span', VisuallyHiddenState> {}

export namespace VisuallyHidden {
  export type Props = VisuallyHiddenProps
  export type State = VisuallyHiddenState
}
