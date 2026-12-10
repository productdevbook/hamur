'use client'
import type * as React from 'react'
import { selectPrimitive } from '@hamur/ui-dom/select'
import { createListSeparator } from '../../internals/listSeparator'
import { instanceContext } from '../../internals/primitive'
import type { BaseUIComponentProps, Orientation } from '../../internals/types'

export interface SelectSeparatorProps extends BaseUIComponentProps<'div', SelectSeparatorState> {
  /**
   * The orientation of the separator.
   * @default 'horizontal'
   */
  orientation?: Orientation | undefined
}

export interface SelectSeparatorState {
  /**
   * The orientation of the separator.
   */
  orientation: Orientation
}

/**
 * A visual separator between items or groups.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Select](https://base-ui.com/react/components/select)
 */
export const SelectSeparator = createListSeparator(
  instanceContext(selectPrimitive),
  false,
) as unknown as React.ForwardRefExoticComponent<
  SelectSeparatorProps & React.RefAttributes<HTMLDivElement>
>

export namespace SelectSeparator {
  export type Props = SelectSeparatorProps
  export type State = SelectSeparatorState
}
