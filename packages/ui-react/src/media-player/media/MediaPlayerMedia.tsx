'use client'
import type { BaseUIComponentProps } from '../../internals/types'
import { usePart } from '../../internals/primitive'
import type { UsePartProps } from '../../internals/primitive'
import { useMediaPlayerInstance } from '../root/MediaPlayerRoot'

/**
 * The app's own media element, which the player reads and controls. Every attribute and child
 * passes through as written. Renders a `<video>` element; `render={<audio />}` for audio.
 *
 * Documentation: [Base UI Media Player](https://base-ui.com/react/components/media-player)
 */
export function MediaPlayerMedia(componentProps: MediaPlayerMedia.Props) {
  return usePart(useMediaPlayerInstance('Media'), 'media', componentProps as UsePartProps, 'video')
}

export interface MediaPlayerMediaState {}

export interface MediaPlayerMediaProps extends BaseUIComponentProps<
  'video',
  MediaPlayerMediaState
> {}

export namespace MediaPlayerMedia {
  export type State = MediaPlayerMediaState
  export type Props = MediaPlayerMediaProps
}
