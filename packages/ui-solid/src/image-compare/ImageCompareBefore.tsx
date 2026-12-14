import { createComponent } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type { PartProps } from '../internals/Element'
import { imageCompareParts } from './ImageCompareRoot'
import type { ImageCompareRootState } from './context'

/**
 * The first layer, shown from the start edge up to the position.
 * Renders a `<div>` element.
 */
export function ImageCompareBefore(props: ImageCompareBeforeProps): JSX.Element {
  return createComponent(imageCompareParts.Before, props as never)
}

export type ImageCompareBeforeState = ImageCompareRootState

export interface ImageCompareBeforeProps
  extends
    PartProps<ImageCompareBeforeState>,
    Omit<JSX.HTMLAttributes<HTMLDivElement>, 'class' | 'style' | 'ref' | 'children'> {}

export namespace ImageCompareBefore {
  export type State = ImageCompareBeforeState
  export type Props = ImageCompareBeforeProps
}
