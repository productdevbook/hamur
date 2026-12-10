'use client'
import type * as React from 'react'
import type { BaseUIComponentProps } from '../../internals/types'
import { imageCropperParts } from '../root/ImageCropperRoot'

/**
 * The box the image is fitted in. Clips the image and holds the crop area.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Image Cropper](https://base-ui.com/react/components/image-cropper)
 */
export const ImageCropperViewport =
  imageCropperParts.Viewport as unknown as React.ForwardRefExoticComponent<
    Omit<ImageCropperViewport.Props, 'ref'> & React.RefAttributes<HTMLDivElement>
  >

export interface ImageCropperViewportState {
  /**
   * Whether the image and the viewport are both measured.
   */
  ready: boolean
  /**
   * Whether the crop area or a handle is being dragged.
   */
  dragging: boolean
  /**
   * Whether the image is being panned or pinched.
   */
  panning: boolean
  /**
   * Whether the zoom is above 1.
   */
  zoomed: boolean
}

export interface ImageCropperViewportProps extends BaseUIComponentProps<
  'div',
  ImageCropperViewportState
> {}

export namespace ImageCropperViewport {
  export type State = ImageCropperViewportState
  export type Props = ImageCropperViewportProps
}
