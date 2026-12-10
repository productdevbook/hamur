'use client'
import type * as React from 'react'
import type { ImageCropperHandlePosition } from '@hamur/ui-core'
import type { BaseUIComponentProps } from '../../internals/types'
import { imageCropperParts } from '../root/ImageCropperRoot'

/**
 * A handle that resizes the crop from an edge or a corner. Not rendered when the crop area is
 * fixed.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Image Cropper](https://base-ui.com/react/components/image-cropper)
 */
export const ImageCropperHandle =
  imageCropperParts.Handle as unknown as React.ForwardRefExoticComponent<
    Omit<ImageCropperHandle.Props, 'ref'> & React.RefAttributes<HTMLDivElement>
  >

export interface ImageCropperHandleState {
  /**
   * The edge or corner the handle resizes from.
   */
  position: ImageCropperHandlePosition
  /**
   * Whether the handle is being dragged.
   */
  dragging: boolean
  /**
   * Whether the component should ignore user interaction.
   */
  disabled: boolean
  /**
   * Whether the handle is on an edge.
   */
  edge: boolean
  /**
   * Whether the handle is on a corner.
   */
  corner: boolean
}

export interface ImageCropperHandleProps extends BaseUIComponentProps<
  'div',
  ImageCropperHandleState
> {
  /**
   * The edge or corner the handle resizes from, physical.
   */
  position: ImageCropperHandlePosition
}

export namespace ImageCropperHandle {
  export type State = ImageCropperHandleState
  export type Props = ImageCropperHandleProps
}
