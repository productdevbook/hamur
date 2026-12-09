'use client'
import type { MediaPlayerButtonState } from '@hamur/ui-core'
import { useMediaPlayerButton } from '../utils/useMediaPlayerButton'
import type { MediaPlayerButtonProps } from '../utils/useMediaPlayerButton'

/**
 * Mutes and unmutes the media; named "Mute" or "Unmute".
 * Renders a `<button>` element.
 *
 * Documentation: [Base UI Media Player](https://base-ui.com/react/components/media-player)
 */
export function MediaPlayerMuteButton(componentProps: MediaPlayerMuteButton.Props) {
  return useMediaPlayerButton(componentProps, 'MuteButton', 'muteButton')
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
