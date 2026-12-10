import type { JSX } from '@solidjs/web'
import type { PartProps } from '../internals/Element'
import { usePart } from '../internals/primitive'
import type { UsePartProps } from '../internals/primitive'
import { useMediaPlayerInstance } from './MediaPlayerRoot'

/**
 * The app's own media element, which the player reads and controls. Every attribute and child
 * passes through as written. Renders a `<video>` element; `render={<audio />}` for audio.
 *
 * Documentation: [Base UI Media Player](https://base-ui.com/react/components/media-player)
 */
export function MediaPlayerMedia(props: MediaPlayerMediaProps): JSX.Element {
  return usePart(useMediaPlayerInstance('Media'), 'media', props as UsePartProps, 'video')
}

export interface MediaPlayerMediaState {}

export interface MediaPlayerMediaProps
  extends
    PartProps<MediaPlayerMediaState>,
    Omit<JSX.VideoHTMLAttributes<HTMLVideoElement>, 'class' | 'style' | 'ref' | 'children'> {}

export namespace MediaPlayerMedia {
  export type State = MediaPlayerMediaState
  export type Props = MediaPlayerMediaProps
}
