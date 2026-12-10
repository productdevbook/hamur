import type { JSX } from '@solidjs/web'
import type { PartProps } from '../internals/Element'
import { usePart } from '../internals/primitive'
import type { UsePartProps } from '../internals/primitive'
import { useMediaPlayerInstance } from './MediaPlayerRoot'

/**
 * Holds the controls; the pointer over it keeps the player from going idle. Not a toolbar: each
 * control is a Tab stop. Renders a `<div>` element.
 *
 * Documentation: [Base UI Media Player](https://base-ui.com/react/components/media-player)
 */
export function MediaPlayerControls(props: MediaPlayerControlsProps): JSX.Element {
  return usePart(useMediaPlayerInstance('Controls'), 'controls', props as UsePartProps, 'div')
}

export interface MediaPlayerControlsState {
  /**
   * Whether the player is playing without activity for `idleTimeout`.
   */
  idle: boolean
}

export interface MediaPlayerControlsProps
  extends
    PartProps<MediaPlayerControlsState>,
    Omit<JSX.HTMLAttributes<HTMLDivElement>, 'class' | 'style' | 'ref' | 'children'> {}

export namespace MediaPlayerControls {
  export type State = MediaPlayerControlsState
  export type Props = MediaPlayerControlsProps
}
