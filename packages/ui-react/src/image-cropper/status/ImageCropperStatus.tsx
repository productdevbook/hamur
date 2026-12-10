'use client'
import type * as React from 'react'
import type { BaseUIComponentProps } from '../../internals/types'
import { imageCropperParts } from '../root/ImageCropperRoot'

/**
 * A visually hidden live region that announces the crop after a change settles, and the image's
 * loading and error.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Image Cropper](https://base-ui.com/react/components/image-cropper)
 */
export const ImageCropperStatus =
  imageCropperParts.Status as unknown as React.ForwardRefExoticComponent<
    Omit<ImageCropperStatus.Props, 'ref'> & React.RefAttributes<HTMLDivElement>
  >

export interface ImageCropperStatusState {}

export interface ImageCropperStatusProps extends Omit<
  BaseUIComponentProps<'div', ImageCropperStatusState>,
  'children'
> {}

export namespace ImageCropperStatus {
  export type State = ImageCropperStatusState
  export type Props = ImageCropperStatusProps
}
