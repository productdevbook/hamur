'use client'
import type * as React from 'react'
import { ComboboxEmpty } from '../../combobox/empty/ComboboxEmpty'
import { spotlightCommandPart } from '../popup/spotlightCommandPart'
import type { BaseUIComponentProps } from '../../internals/types'

/**
 * Renders its children only when no command matches the query.
 * Announces changes politely to screen readers.
 * Keep it mounted and outside `Spotlight.List`.
 * Renders a `<div>` element.
 */
export const SpotlightEmpty = spotlightCommandPart(ComboboxEmpty) as unknown as SpotlightEmpty

export interface SpotlightEmpty {
  (componentProps: SpotlightEmptyProps & React.RefAttributes<HTMLDivElement>): React.JSX.Element
}

export interface SpotlightEmptyState {}

export interface SpotlightEmptyProps extends BaseUIComponentProps<'div', SpotlightEmptyState> {}

export namespace SpotlightEmpty {
  export type State = SpotlightEmptyState
  export type Props = SpotlightEmptyProps
}
