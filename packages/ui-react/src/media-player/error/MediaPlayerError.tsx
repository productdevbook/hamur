'use client'
import type { MediaPlayerError as MediaPlayerErrorCode } from '@hamur/ui-core'
import { getMediaPlayerErrorText } from '@hamur/ui-dom/media-player-primitive'
import type { BaseUIComponentProps } from '../../internals/types'
import { usePart } from '../../internals/primitive'
import type { UsePartProps } from '../../internals/primitive'
import { useMediaPlayerInstance } from '../root/MediaPlayerRoot'

/**
 * Says what stopped the media, as an alert, only while there is a media error; the children or
 * the label of the error. Renders a `<div>` element.
 *
 * Documentation: [Base UI Media Player](https://base-ui.com/react/components/media-player)
 */
export function MediaPlayerError(componentProps: MediaPlayerError.Props) {
  const instance = useMediaPlayerInstance('Error')
  const children =
    componentProps.children ??
    getMediaPlayerErrorText(instance.state as never, instance.options as never)
  return usePart(instance, 'error', { ...componentProps, children } as UsePartProps, 'div')
}

export interface MediaPlayerErrorState {
  /**
   * The media error.
   */
  error: MediaPlayerErrorCode | null
}

export interface MediaPlayerErrorProps extends BaseUIComponentProps<'div', MediaPlayerErrorState> {}

export namespace MediaPlayerError {
  export type State = MediaPlayerErrorState
  export type Props = MediaPlayerErrorProps
}
