'use client'
import type * as React from 'react'
import type { BaseUIComponentProps } from '../../internals/types'
import { imageCropperParts } from '../root/ImageCropperRoot'

/**
 * Guide lines over the crop area, hidden from assistive technology.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Image Cropper](https://base-ui.com/react/components/image-cropper)
 */
export const ImageCropperGrid =
  imageCropperParts.Grid as unknown as React.ForwardRefExoticComponent<
    Omit<ImageCropperGrid.Props, 'ref'> & React.RefAttributes<HTMLDivElement>
  >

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

export interface ImageCropperGridProps extends BaseUIComponentProps<'div', ImageCropperGridState> {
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
