import { createComponent } from 'solid-js'
import type { JSX } from '@solidjs/web'
import { ComboboxList } from '../combobox/ComboboxList'
import { useSpotlightCommand } from './useSpotlightCommand'
import type { PartProps } from '../internals/primitive-popup'

export interface SpotlightListState {
  /** Whether the list is empty. */
  empty: boolean
}

export interface SpotlightListProps extends Omit<PartProps<SpotlightListState>, 'children'> {
  children?: JSX.Element | ((item: any, index: number) => JSX.Element)
  [attribute: string]: any
}

/**
 * The list of commands, always shown: a listbox the input controls.
 * Keep `Spotlight.Empty` and `Spotlight.Status` outside it.
 * Renders a `<div>` element.
 */
export function SpotlightList(props: SpotlightListProps): JSX.Element {
  useSpotlightCommand()
  return createComponent(ComboboxList, props as never)
}
