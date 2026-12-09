'use client'
import type * as React from 'react'
import { directionProviderPrimitive } from '@hamur/ui-core/direction'
import type { TextDirection } from '@hamur/ui-core/direction'
import { createProvider } from '../internals/primitive'

/**
 * Enables RTL behavior for Base UI components.
 *
 * Documentation: [Base UI Direction Provider](https://base-ui.com/react/utils/direction-provider)
 */
export const DirectionProvider: React.FC<DirectionProvider.Props> = createProvider(
  directionProviderPrimitive,
)

export interface DirectionProviderState {}

export interface DirectionProviderProps {
  children?: React.ReactNode
  /**
   * The reading direction of the text
   * @default 'ltr'
   */
  direction?: TextDirection | undefined
}

export namespace DirectionProvider {
  export type State = DirectionProviderState
  export type Props = DirectionProviderProps
}
