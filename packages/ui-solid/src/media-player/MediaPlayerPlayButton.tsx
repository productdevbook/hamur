import type { JSX } from '@solidjs/web'
import type { MediaPlayerButtonState } from '@hamur/ui-core'
import { useMediaPlayerButton } from './MediaPlayerButton'
import type { MediaPlayerButtonProps } from './MediaPlayerButton'

/**
 * Plays the media while it is paused and pauses it otherwise; named "Play" or "Pause".
 * Renders a `<button>` element.
 *
 * Documentation: [Base UI Media Player](https://base-ui.com/react/components/media-player)
 */
export function MediaPlayerPlayButton(props: MediaPlayerPlayButtonProps): JSX.Element {
  return useMediaPlayerButton(props, 'PlayButton', 'playButton')
}

export interface MediaPlayerPlayButtonState extends MediaPlayerButtonState {
  /**
   * Whether the media is playing.
   */
  playing: boolean
  /**
   * Whether the media is paused.
   */
  paused: boolean
  /**
   * Whether the media has ended.
   */
  ended: boolean
}

export interface MediaPlayerPlayButtonProps extends MediaPlayerButtonProps<MediaPlayerPlayButtonState> {}

export namespace MediaPlayerPlayButton {
  export type State = MediaPlayerPlayButtonState
  export type Props = MediaPlayerPlayButtonProps
}
