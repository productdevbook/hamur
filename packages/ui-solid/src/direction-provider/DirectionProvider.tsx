import { createComponent } from 'solid-js'
import type { JSX } from '@solidjs/web'
import { directionProviderPrimitive, directionProviderTags } from '@hamur/ui-core'
import type { TextDirection } from '@hamur/ui-core'
import { createParts } from '../internals/primitive'

const parts = createParts(directionProviderPrimitive, directionProviderTags)

/**
 * Enables RTL behavior for Base UI components.
 *
 * Documentation: [Base UI Direction Provider](https://base-ui.com/react/utils/direction-provider)
 */
export function DirectionProvider(props: DirectionProviderProps): JSX.Element {
  return createComponent(parts.Root, props as never)
}

export { useDirection, useProvidedDirection } from '../internals/direction'
export type { TextDirection }

export interface DirectionProviderState {}

export interface DirectionProviderProps {
  children?: JSX.Element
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
