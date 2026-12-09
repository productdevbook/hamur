import { createComponent } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type { PartProps } from '../internals/Element'
import { imageCropperParts } from './ImageCropperRoot'

/**
 * A visually hidden live region that announces the crop after a change settles, and the image's
 * loading and error.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Image Cropper](https://base-ui.com/react/components/image-cropper)
 */
export function ImageCropperStatus(props: ImageCropperStatusProps): JSX.Element {
  return createComponent(imageCropperParts.Status, props as never)
}

export interface ImageCropperStatusState {}

export interface ImageCropperStatusProps
  extends
    Omit<PartProps<ImageCropperStatusState>, 'children'>,
    Omit<JSX.HTMLAttributes<HTMLDivElement>, 'class' | 'style' | 'ref' | 'children'> {}

export namespace ImageCropperStatus {
  export type State = ImageCropperStatusState
  export type Props = ImageCropperStatusProps
}
