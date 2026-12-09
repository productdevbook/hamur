'use client'
import type * as React from 'react'
import { ComboboxSeparator } from '../../combobox/separator/ComboboxSeparator'
import type { BaseUIComponentProps, Orientation } from '../../internals/types'

/**
 * A visual separator between commands or groups.
 * Renders a `<div>` element.
 */
export const SpotlightSeparator = ComboboxSeparator as unknown as SpotlightSeparator

export interface SpotlightSeparator {
  (componentProps: SpotlightSeparatorProps & React.RefAttributes<HTMLDivElement>): React.JSX.Element
}

export interface SpotlightSeparatorProps extends BaseUIComponentProps<
  'div',
  SpotlightSeparatorState
> {
  /**
   * The orientation of the separator.
   * @default 'horizontal'
   */
  orientation?: Orientation | undefined
}

export interface SpotlightSeparatorState {
  /**
   * The orientation of the separator.
   */
  orientation: Orientation
}

export namespace SpotlightSeparator {
  export type Props = SpotlightSeparatorProps
  export type State = SpotlightSeparatorState
}
