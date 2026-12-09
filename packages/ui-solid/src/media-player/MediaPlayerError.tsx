import { merge } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type { MediaPlayerError as MediaPlayerErrorCode } from '@hamur/ui-core'
import { getMediaPlayerErrorText } from '@hamur/ui-dom/media-player-primitive'
import type { MediaPlayerOptions, MediaPlayerView } from '@hamur/ui-dom/media-player-primitive'
import type { PartProps } from '../internals/Element'
import { usePart, useSelect } from '../internals/primitive'
import type { UsePartProps } from '../internals/primitive'
import { useMediaPlayerInstance } from './MediaPlayerRoot'

const selectText = (state: MediaPlayerView, options: MediaPlayerOptions) =>
  getMediaPlayerErrorText(state, options)

/**
 * Says what stopped the media, as an alert, only while there is a media error; the children or
 * the label of the error. Renders a `<div>` element.
 *
 * Documentation: [Base UI Media Player](https://base-ui.com/react/components/media-player)
 */
export function MediaPlayerError(props: MediaPlayerErrorProps): JSX.Element {
  const instance = useMediaPlayerInstance('Error')
  const text = useSelect(instance, selectText)
  return usePart(
    instance,
    'error',
    merge(props, {
      get children() {
        return props.children ?? text()
      },
    }) as UsePartProps,
    'div',
  )
}

export interface MediaPlayerErrorState {
  /**
   * The media error.
   */
  error: MediaPlayerErrorCode | null
}

export interface MediaPlayerErrorProps
  extends
    PartProps<MediaPlayerErrorState>,
    Omit<JSX.HTMLAttributes<HTMLDivElement>, 'class' | 'style' | 'ref' | 'children'> {}

export namespace MediaPlayerError {
  export type State = MediaPlayerErrorState
  export type Props = MediaPlayerErrorProps
}
