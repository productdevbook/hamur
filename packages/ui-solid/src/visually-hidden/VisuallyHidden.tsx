import { createComponent } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type { VisuallyHiddenState as CoreVisuallyHiddenState } from '@hamur/ui-core'
import { visuallyHiddenPrimitive, visuallyHiddenTags } from '@hamur/ui-core/visually-hidden'
import type { PartProps } from '../internals/Element'
import { createParts } from '../internals/primitive'

const parts = createParts(visuallyHiddenPrimitive, visuallyHiddenTags)

/**
 * Content that is not painted and takes no room in the layout, and stays in the accessibility tree.
 * Renders a `<span>` element.
 */
export function VisuallyHidden(props: VisuallyHiddenProps): JSX.Element {
  return createComponent(parts.Root, props as never)
}

export interface VisuallyHiddenState extends CoreVisuallyHiddenState {}

export interface VisuallyHiddenProps
  extends
    PartProps<VisuallyHiddenState>,
    Omit<JSX.HTMLAttributes<HTMLSpanElement>, 'class' | 'style' | 'ref' | 'children'> {}

export namespace VisuallyHidden {
  export type Props = VisuallyHiddenProps
  export type State = VisuallyHiddenState
}
