import { createComponent } from 'solid-js'
import type { JSX } from '@solidjs/web'
import { ComboboxGroup } from '../combobox/ComboboxGroup'
import { useSpotlightCommand } from './useSpotlightCommand'
import type { PartProps } from '../internals/primitive-popup'

export interface SpotlightGroupState {}

export interface SpotlightGroupProps extends PartProps<SpotlightGroupState> {
  /**
   * Items to be rendered within this group.
   * When provided, child `Collection` components will use these items.
   */
  items?: readonly any[] | undefined
  [attribute: string]: any
}

/**
 * Groups related commands with the corresponding label.
 * Renders a `<div>` element.
 */
export function SpotlightGroup(props: SpotlightGroupProps): JSX.Element {
  useSpotlightCommand()
  return createComponent(ComboboxGroup, props as never)
}
