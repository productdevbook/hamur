import { createComponent } from 'solid-js'
import type { JSX } from '@solidjs/web'
import { ComboboxCollection } from '../combobox/ComboboxCollection'
import { useSpotlightCommand } from './useSpotlightCommand'

export interface SpotlightCollectionState {}

export interface SpotlightCollectionProps {
  children: (item: any, index: number) => JSX.Element
}

/**
 * Renders the filtered commands, or the commands of its `Spotlight.Group`.
 * Doesn't render its own HTML element.
 *
 * If rendering a flat list, pass a function child to the `List` component instead, which implicitly wraps it.
 */
export function SpotlightCollection(props: SpotlightCollectionProps): JSX.Element {
  useSpotlightCommand()
  return createComponent(ComboboxCollection, props)
}
