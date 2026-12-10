'use client'
import type * as React from 'react'
import type { ImageLoadingStatus } from '@hamur/ui-core'
import type { BaseUIComponentProps } from '../../internals/types'
import { imageCropperParts } from '../root/ImageCropperRoot'

/**
 * The image to crop, placed by the zoom, the pan, the rotation and the flip.
 * Renders an `<img>` element.
 *
 * Documentation: [Base UI Image Cropper](https://base-ui.com/react/components/image-cropper)
 */
export const ImageCropperImage =
  imageCropperParts.Image as unknown as React.ForwardRefExoticComponent<
    Omit<ImageCropperImage.Props, 'ref'> & React.RefAttributes<HTMLImageElement>
  >

export interface ImageCropperImageState {
  /**
   * Whether the image is loading.
   */
  loading: boolean
  /**
   * Whether the image failed to load.
   */
  error: boolean
  /**
   * Whether the flip is `'horizontal'` or `'both'`.
   */
  flipHorizontal: boolean
  /**
   * Whether the flip is `'vertical'` or `'both'`.
   */
  flipVertical: boolean
}

export interface ImageCropperImageProps extends Omit<
  BaseUIComponentProps<'img', ImageCropperImageState>,
  'src'
> {
  /**
   * The image: a URL, or a `Blob` or `File` shown through an object URL.
   */
  src?: string | Blob | undefined
  /**
   * Callback fired when the loading status changes.
   */
  onLoadingStatusChange?: ((status: ImageLoadingStatus) => void) | undefined
}

export namespace ImageCropperImage {
  export type State = ImageCropperImageState
  export type Props = ImageCropperImageProps
}
