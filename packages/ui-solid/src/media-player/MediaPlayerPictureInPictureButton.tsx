import type { JSX } from '@solidjs/web'
import type { MediaPlayerButtonState } from '@hamur/ui-core'
import { useMediaPlayerButton } from './MediaPlayerButton'
import type { MediaPlayerButtonProps } from './MediaPlayerButton'

/**
 * Enters and exits picture-in-picture; named "Enter picture-in-picture" or "Exit picture-in-picture".
 * Renders a `<button>` element.
 *
 * Documentation: [Base UI Media Player](https://base-ui.com/react/components/media-player)
 */
export function MediaPlayerPictureInPictureButton(
  props: MediaPlayerPictureInPictureButtonProps,
): JSX.Element {
  return useMediaPlayerButton(props, 'PictureInPictureButton', 'pictureInPictureButton')
}

export interface MediaPlayerPictureInPictureButtonState extends MediaPlayerButtonState {
  /**
   * Whether the video is in picture-in-picture.
   */
  pictureInPicture: boolean
}

export interface MediaPlayerPictureInPictureButtonProps extends MediaPlayerButtonProps<MediaPlayerPictureInPictureButtonState> {}

export namespace MediaPlayerPictureInPictureButton {
  export type State = MediaPlayerPictureInPictureButtonState
  export type Props = MediaPlayerPictureInPictureButtonProps
}
