'use client'
import type * as React from 'react'
import type { BaseUIComponentProps } from '../../internals/types'
import { imageCompareParts } from '../root/ImageCompareRoot'
import type { ImageCompareRoot } from '../root/ImageCompareRoot'

/**
 * The second layer, shown from the position to the end edge.
 * Renders a `<div>` element.
 */
export const ImageCompareAfter =
  imageCompareParts.After as unknown as React.ForwardRefExoticComponent<
    Omit<ImageCompareAfter.Props, 'ref'> & React.RefAttributes<HTMLDivElement>
  >

export type ImageCompareAfterState = ImageCompareRoot.State

export interface ImageCompareAfterProps extends BaseUIComponentProps<
  'div',
  ImageCompareAfter.State
> {}

export namespace ImageCompareAfter {
  export type State = ImageCompareAfterState
  export type Props = ImageCompareAfterProps
}
