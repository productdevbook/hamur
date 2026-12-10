import type { JSX } from '@solidjs/web'
import type { MediaPlayerButtonState } from '@hamur/ui-core'
import { useMediaPlayerButton } from './MediaPlayerButton'
import type { MediaPlayerButtonProps } from './MediaPlayerButton'

/**
 * Mutes and unmutes the media; named "Mute" or "Unmute".
 * Renders a `<button>` element.
 *
 * Documentation: [Base UI Media Player](https://base-ui.com/react/components/media-player)
 */
export function MediaPlayerMuteButton(props: MediaPlayerMuteButtonProps): JSX.Element {
  return useMediaPlayerButton(props, 'MuteButton', 'muteButton')
}

export interface MediaPlayerMuteButtonState extends MediaPlayerButtonState {
  /**
   * Whether the media is muted.
   */
  muted: boolean
}

export interface MediaPlayerMuteButtonProps extends MediaPlayerButtonProps<MediaPlayerMuteButtonState> {}

export namespace MediaPlayerMuteButton {
  export type State = MediaPlayerMuteButtonState
  export type Props = MediaPlayerMuteButtonProps
}
