import { createComponent } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type { PartProps } from '../internals/Element'
import { imageCompareParts } from './ImageCompareRoot'
import type { ImageCompareRootState } from './context'

/**
 * The second layer, shown from the position to the end edge.
 * Renders a `<div>` element.
 */
export function ImageCompareAfter(props: ImageCompareAfterProps): JSX.Element {
  return createComponent(imageCompareParts.After, props as never)
}

export type ImageCompareAfterState = ImageCompareRootState

export interface ImageCompareAfterProps
  extends
    PartProps<ImageCompareAfterState>,
    Omit<JSX.HTMLAttributes<HTMLDivElement>, 'class' | 'style' | 'ref' | 'children'> {}

export namespace ImageCompareAfter {
  export type State = ImageCompareAfterState
  export type Props = ImageCompareAfterProps
}
