'use client'
import type * as React from 'react'
import type { BaseUIComponentProps } from '../../internals/types'
import { imageCompareParts } from '../root/ImageCompareRoot'
import type { ImageCompareRoot } from '../root/ImageCompareRoot'

/**
 * The first layer, shown from the start edge up to the position.
 * Renders a `<div>` element.
 */
export const ImageCompareBefore =
  imageCompareParts.Before as unknown as React.ForwardRefExoticComponent<
    Omit<ImageCompareBefore.Props, 'ref'> & React.RefAttributes<HTMLDivElement>
  >

export type ImageCompareBeforeState = ImageCompareRoot.State

export interface ImageCompareBeforeProps extends BaseUIComponentProps<
  'div',
  ImageCompareBefore.State
> {}

export namespace ImageCompareBefore {
  export type State = ImageCompareBeforeState
  export type Props = ImageCompareBeforeProps
}
