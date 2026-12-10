import { createComponent } from 'solid-js'
import type { JSX } from '@solidjs/web'
import { separatorPrimitive, separatorTags } from '@hamur/ui-core/separator'
import type { SeparatorOrientation, SeparatorState as CoreSeparatorState } from '@hamur/ui-core'
import type { PartProps } from '../internals/Element'
import { createParts } from '../internals/primitive'

const parts = createParts(separatorPrimitive, separatorTags)

/**
 * A separator element accessible to screen readers.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Separator](https://base-ui.com/react/components/separator)
 */
export function Separator(props: SeparatorProps): JSX.Element {
  return createComponent(parts.Root, props as never)
}

export interface SeparatorState extends CoreSeparatorState {}

export interface SeparatorProps
  extends
    PartProps<SeparatorState>,
    Omit<JSX.HTMLAttributes<HTMLDivElement>, 'class' | 'style' | 'ref' | 'children'> {
  /**
   * The orientation of the separator.
   * @default 'horizontal'
   */
  orientation?: SeparatorOrientation | undefined
}

export namespace Separator {
  export type Props = SeparatorProps
  export type State = SeparatorState
}
