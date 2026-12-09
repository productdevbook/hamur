import type { JSX } from '@solidjs/web'
import type { MediaPlayerButtonState } from '@hamur/ui-core'
import { useMediaPlayerButton } from './MediaPlayerButton'
import type { MediaPlayerButtonProps } from './MediaPlayerButton'

/**
 * Seeks by `amount` seconds, clamped to the media; named "Forward {time}" or "Back {time}".
 * Renders a `<button>` element.
 *
 * Documentation: [Base UI Media Player](https://base-ui.com/react/components/media-player)
 */
export function MediaPlayerSeekButton(props: MediaPlayerSeekButtonProps): JSX.Element {
  return useMediaPlayerButton(props, 'SeekButton', 'seekButton')
}

export interface MediaPlayerSeekButtonState extends MediaPlayerButtonState {}

export interface MediaPlayerSeekButtonProps extends MediaPlayerButtonProps<MediaPlayerSeekButtonState> {
  /**
   * The seconds to seek by; a negative amount seeks back.
   * @default 10
   */
  amount?: number | undefined
}

export namespace MediaPlayerSeekButton {
  export type State = MediaPlayerSeekButtonState
  export type Props = MediaPlayerSeekButtonProps
}
