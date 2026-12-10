import { createComponent } from 'solid-js'
import type { JSX } from '@solidjs/web'
import { ComboboxSeparator } from '../combobox/ComboboxSeparator'
import type { PartProps } from '../internals/primitive-popup'

export interface SpotlightSeparatorState {
  /** The orientation of the separator. */
  orientation: 'horizontal' | 'vertical'
}

export interface SpotlightSeparatorProps extends PartProps<SpotlightSeparatorState> {
  /**
   * The orientation of the separator.
   * @default 'horizontal'
   */
  orientation?: 'horizontal' | 'vertical' | undefined
  [attribute: string]: any
}

/**
 * A visual separator between commands or groups.
 * Renders a `<div>` element.
 */
export function SpotlightSeparator(props: SpotlightSeparatorProps): JSX.Element {
  return createComponent(ComboboxSeparator, props as never)
}
