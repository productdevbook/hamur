'use client'
import type * as React from 'react'
import { ComboboxCollection } from '../../combobox/collection/ComboboxCollection'
import { spotlightCommandPart } from '../popup/spotlightCommandPart'

/**
 * Renders the filtered commands, or the commands of its `Spotlight.Group`.
 * Doesn't render its own HTML element.
 *
 * If rendering a flat list, pass a function child to the `List` component instead, which implicitly wraps it.
 */
export const SpotlightCollection = spotlightCommandPart(ComboboxCollection) as unknown as (
  props: SpotlightCollection.Props,
) => React.JSX.Element

export interface SpotlightCollectionState {}

export interface SpotlightCollectionProps {
  children: (item: any, index: number) => React.ReactNode
}

export namespace SpotlightCollection {
  export type State = SpotlightCollectionState
  export type Props = SpotlightCollectionProps
}
