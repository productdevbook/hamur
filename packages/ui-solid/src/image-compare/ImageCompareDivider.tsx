import { createComponent } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type { PartProps } from '../internals/Element'
import { imageCompareParts } from './ImageCompareRoot'
import type { ImageCompareRootState } from './context'

/**
 * The line at the position, across the comparison, hidden from assistive technology.
 * Renders a `<div>` element.
 */
export function ImageCompareDivider(props: ImageCompareDividerProps): JSX.Element {
  return createComponent(imageCompareParts.Divider, props as never)
}

export type ImageCompareDividerState = ImageCompareRootState

export interface ImageCompareDividerProps
  extends
    PartProps<ImageCompareDividerState>,
    Omit<JSX.HTMLAttributes<HTMLDivElement>, 'class' | 'style' | 'ref' | 'children'> {}

export namespace ImageCompareDivider {
  export type State = ImageCompareDividerState
  export type Props = ImageCompareDividerProps
}
