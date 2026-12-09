import { createComponent } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type { PartProps } from '../internals/Element'
import { imageCropperParts } from './ImageCropperRoot'

/**
 * The box the image is fitted in. Clips the image and holds the crop area.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Image Cropper](https://base-ui.com/react/components/image-cropper)
 */
export function ImageCropperViewport(props: ImageCropperViewportProps): JSX.Element {
  return createComponent(imageCropperParts.Viewport, props as never)
}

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

export interface ImageCropperViewportProps
  extends
    PartProps<ImageCropperViewportState>,
    Omit<JSX.HTMLAttributes<HTMLDivElement>, 'class' | 'style' | 'ref' | 'children'> {}

export namespace ImageCropperViewport {
  export type State = ImageCropperViewportState
  export type Props = ImageCropperViewportProps
}
