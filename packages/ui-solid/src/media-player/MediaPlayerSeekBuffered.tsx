import { merge } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type { PartProps } from '../internals/Element'
import { usePart } from '../internals/primitive'
import type { UsePartProps } from '../internals/primitive'
import { useSliderOrientation } from '../slider/SliderRoot'
import { useMediaPlayerInstance } from './MediaPlayerRoot'

/**
 * How far the media is buffered from the current time, as a width (or a height when vertical)
 * and `--media-buffered`. Place it inside the SeekTrack. Renders a `<div>` element.
 *
 * Documentation: [Base UI Media Player](https://base-ui.com/react/components/media-player)
 */
export function MediaPlayerSeekBuffered(props: MediaPlayerSeekBufferedProps): JSX.Element {
  const instance = useMediaPlayerInstance('SeekBuffered')
  const orientation = useSliderOrientation()
  return usePart(
    instance,
    'seekBuffered',
    merge(props, {
      get orientation() {
        return orientation()
      },
    }) as UsePartProps,
    'div',
  )
}

export interface MediaPlayerSeekBufferedState {}

export interface MediaPlayerSeekBufferedProps
  extends
    PartProps<MediaPlayerSeekBufferedState>,
    Omit<JSX.HTMLAttributes<HTMLDivElement>, 'class' | 'style' | 'ref' | 'children'> {}

export namespace MediaPlayerSeekBuffered {
  export type State = MediaPlayerSeekBufferedState
  export type Props = MediaPlayerSeekBufferedProps
}
