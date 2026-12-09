'use client'
import type * as React from 'react'
import { separatorPrimitive, separatorTags } from '@hamur/ui-core/separator'
import { createParts } from '../internals/primitive'
import type { BaseUIComponentProps, Orientation } from '../internals/types'

/**
 * A separator element accessible to screen readers.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Separator](https://base-ui.com/react/components/separator)
 */
export const Separator = createParts(separatorPrimitive, separatorTags)
  .Root as unknown as React.ForwardRefExoticComponent<
  Omit<Separator.Props, 'ref'> & React.RefAttributes<HTMLDivElement>
>

export interface SeparatorProps extends BaseUIComponentProps<'div', SeparatorState> {
  /**
   * The orientation of the separator.
   * @default 'horizontal'
   */
  orientation?: Orientation | undefined
}

export interface SeparatorState {
  /**
   * The orientation of the separator.
   */
  orientation: Orientation
}

export namespace Separator {
  export type Props = SeparatorProps
  export type State = SeparatorState
}
