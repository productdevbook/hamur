import type { Snippet } from 'svelte'
import type { TextDirection } from '@hamur/ui-core'

export type { TextDirection }

export interface DirectionProviderState {}

export interface DirectionProviderProps {
  children?: Snippet | undefined
  /**
   * The reading direction of the text
   * @default 'ltr'
   */
  direction?: TextDirection | undefined
}

export type DirectionProviderRootProps = DirectionProviderProps
