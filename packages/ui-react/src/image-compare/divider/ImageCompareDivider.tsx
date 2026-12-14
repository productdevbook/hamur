'use client'
import type * as React from 'react'
import type { BaseUIComponentProps } from '../../internals/types'
import { imageCompareParts } from '../root/ImageCompareRoot'
import type { ImageCompareRoot } from '../root/ImageCompareRoot'

/**
 * The line at the position, across the comparison, hidden from assistive technology.
 * Renders a `<div>` element.
 */
export const ImageCompareDivider =
  imageCompareParts.Divider as unknown as React.ForwardRefExoticComponent<
    Omit<ImageCompareDivider.Props, 'ref'> & React.RefAttributes<HTMLDivElement>
  >

export type ImageCompareDividerState = ImageCompareRoot.State

export interface ImageCompareDividerProps extends BaseUIComponentProps<
  'div',
  ImageCompareDivider.State
> {}

export namespace ImageCompareDivider {
  export type State = ImageCompareDividerState
  export type Props = ImageCompareDividerProps
}
