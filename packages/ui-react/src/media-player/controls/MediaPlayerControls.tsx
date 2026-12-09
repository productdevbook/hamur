'use client'
import type { BaseUIComponentProps } from '../../internals/types'
import { usePart } from '../../internals/primitive'
import type { UsePartProps } from '../../internals/primitive'
import { useMediaPlayerInstance } from '../root/MediaPlayerRoot'

/**
 * Holds the controls; the pointer over it keeps the player from going idle. Not a toolbar: each
 * control is a Tab stop. Renders a `<div>` element.
 *
 * Documentation: [Base UI Media Player](https://base-ui.com/react/components/media-player)
 */
export function MediaPlayerControls(componentProps: MediaPlayerControls.Props) {
  return usePart(
    useMediaPlayerInstance('Controls'),
    'controls',
    componentProps as UsePartProps,
    'div',
  )
}

export interface MediaPlayerControlsState {
  /**
   * Whether the player is playing without activity for `idleTimeout`.
   */
  idle: boolean
}

export interface MediaPlayerControlsProps extends BaseUIComponentProps<
  'div',
  MediaPlayerControlsState
> {}

export namespace MediaPlayerControls {
  export type State = MediaPlayerControlsState
  export type Props = MediaPlayerControlsProps
}
