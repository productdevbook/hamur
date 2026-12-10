import { createComponent } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type { PartProps } from '../internals/Element'
import { imageCropperParts } from './ImageCropperRoot'

/**
 * Guide lines over the crop area, hidden from assistive technology.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Image Cropper](https://base-ui.com/react/components/image-cropper)
 */
export function ImageCropperGrid(props: ImageCropperGridProps): JSX.Element {
  return createComponent(imageCropperParts.Grid, props as never)
}

export interface ImageCropperGridState {
  /**
   * The number of rows.
   */
  rows: number
  /**
   * The number of columns.
   */
  columns: number
  /**
   * Whether the crop area or a handle is being dragged.
   */
  dragging: boolean
  /**
   * Whether a handle is being dragged.
   */
  resizing: boolean
}

export interface ImageCropperGridProps
  extends
    PartProps<ImageCropperGridState>,
    Omit<JSX.HTMLAttributes<HTMLDivElement>, 'class' | 'style' | 'ref' | 'children'> {
  /**
   * The number of rows, written to `--grid-rows`.
   * @default 3
   */
  rows?: number | undefined
  /**
   * The number of columns, written to `--grid-columns`.
   * @default 3
   */
  columns?: number | undefined
}

export namespace ImageCropperGrid {
  export type State = ImageCropperGridState
  export type Props = ImageCropperGridProps
}
