import type { JSX } from '@solidjs/web'
import type { MediaPlayerButtonState } from '@hamur/ui-core'
import { useMediaPlayerButton } from './MediaPlayerButton'
import type { MediaPlayerButtonProps } from './MediaPlayerButton'

/**
 * Shows and hides the captions or subtitles; named "Show captions" or "Hide captions".
 * Renders a `<button>` element.
 *
 * Documentation: [Base UI Media Player](https://base-ui.com/react/components/media-player)
 */
export function MediaPlayerCaptionsButton(props: MediaPlayerCaptionsButtonProps): JSX.Element {
  return useMediaPlayerButton(props, 'CaptionsButton', 'captionsButton')
}

export interface MediaPlayerCaptionsButtonState extends MediaPlayerButtonState {
  /**
   * Whether a captions or subtitles track is shown.
   */
  showing: boolean
}

export interface MediaPlayerCaptionsButtonProps extends MediaPlayerButtonProps<MediaPlayerCaptionsButtonState> {}

export namespace MediaPlayerCaptionsButton {
  export type State = MediaPlayerCaptionsButtonState
  export type Props = MediaPlayerCaptionsButtonProps
}
