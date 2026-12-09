import { createComponent } from 'solid-js'
import type { JSX } from '@solidjs/web'
import { ComboboxEmpty } from '../combobox/ComboboxEmpty'
import { useSpotlightCommand } from './useSpotlightCommand'
import type { PartProps } from '../internals/primitive-popup'

export interface SpotlightEmptyState {}

export interface SpotlightEmptyProps extends PartProps<SpotlightEmptyState> {
  [attribute: string]: any
}

/**
 * Renders its children only when no command matches the query.
 * Announces changes politely to screen readers.
 * Keep it mounted and outside `Spotlight.List`.
 * Renders a `<div>` element.
 */
export function SpotlightEmpty(props: SpotlightEmptyProps): JSX.Element {
  useSpotlightCommand()
  return createComponent(ComboboxEmpty, props as never)
}
