import { createComponent } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type { ImageCropperHandlePosition } from '@hamur/ui-core'
import type { PartProps } from '../internals/Element'
import { imageCropperParts } from './ImageCropperRoot'

/**
 * A handle that resizes the crop from an edge or a corner. Not rendered when the crop area is
 * fixed.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Image Cropper](https://base-ui.com/react/components/image-cropper)
 */
export function ImageCropperHandle(props: ImageCropperHandleProps): JSX.Element {
  return createComponent(imageCropperParts.Handle, props as never)
}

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

export interface ImageCropperHandleProps
  extends
    PartProps<ImageCropperHandleState>,
    Omit<JSX.HTMLAttributes<HTMLDivElement>, 'class' | 'style' | 'ref' | 'children'> {
  /**
   * The edge or corner the handle resizes from, physical.
   */
  position: ImageCropperHandlePosition
}

export namespace ImageCropperHandle {
  export type State = ImageCropperHandleState
  export type Props = ImageCropperHandleProps
}
