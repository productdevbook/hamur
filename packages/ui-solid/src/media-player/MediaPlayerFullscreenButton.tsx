import type { JSX } from '@solidjs/web'
import type { MediaPlayerButtonState } from '@hamur/ui-core'
import { useMediaPlayerButton } from './MediaPlayerButton'
import type { MediaPlayerButtonProps } from './MediaPlayerButton'

/**
 * Enters and exits fullscreen on the Root; named "Enter fullscreen" or "Exit fullscreen".
 * Renders a `<button>` element.
 *
 * Documentation: [Base UI Media Player](https://base-ui.com/react/components/media-player)
 */
export function MediaPlayerFullscreenButton(props: MediaPlayerFullscreenButtonProps): JSX.Element {
  return useMediaPlayerButton(props, 'FullscreenButton', 'fullscreenButton')
}

export interface MediaPlayerFullscreenButtonState extends MediaPlayerButtonState {
  /**
   * Whether the player is fullscreen.
   */
  fullscreen: boolean
}

export interface MediaPlayerFullscreenButtonProps extends MediaPlayerButtonProps<MediaPlayerFullscreenButtonState> {}

export namespace MediaPlayerFullscreenButton {
  export type State = MediaPlayerFullscreenButtonState
  export type Props = MediaPlayerFullscreenButtonProps
}
