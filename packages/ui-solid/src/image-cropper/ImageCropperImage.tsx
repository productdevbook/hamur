import { createComponent } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type { ImageLoadingStatus } from '@hamur/ui-core'
import type { PartProps } from '../internals/Element'
import { imageCropperParts } from './ImageCropperRoot'

/**
 * The image to crop, placed by the zoom, the pan, the rotation and the flip.
 * Renders an `<img>` element.
 *
 * Documentation: [Base UI Image Cropper](https://base-ui.com/react/components/image-cropper)
 */
export function ImageCropperImage(props: ImageCropperImageProps): JSX.Element {
  return createComponent(imageCropperParts.Image, props as never)
}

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

export interface ImageCropperImageProps
  extends
    PartProps<ImageCropperImageState>,
    Omit<
      JSX.ImgHTMLAttributes<HTMLImageElement>,
      'class' | 'style' | 'ref' | 'children' | 'src' | 'crossOrigin'
    > {
  /**
   * The image: a URL, or a `Blob` or `File` shown through an object URL.
   */
  src?: string | Blob | undefined
  /**
   * How the image is fetched: without credentials (`'anonymous'`) or with them.
   */
  crossOrigin?: 'anonymous' | 'use-credentials' | '' | undefined
  /**
   * Callback fired when the loading status changes.
   */
  onLoadingStatusChange?: ((status: ImageLoadingStatus) => void) | undefined
}

export namespace ImageCropperImage {
  export type State = ImageCropperImageState
  export type Props = ImageCropperImageProps
}
