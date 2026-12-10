'use client'
import type { BaseUIComponentProps } from '../../internals/types'
import { usePart } from '../../internals/primitive'
import type { UsePartProps } from '../../internals/primitive'
import { useSliderOrientation } from '../../slider/root/SliderRoot'
import { useMediaPlayerInstance } from '../root/MediaPlayerRoot'

/**
 * How far the media is buffered from the current time, as a width (or a height when vertical)
 * and `--media-buffered`. Place it inside the SeekTrack. Renders a `<div>` element.
 *
 * Documentation: [Base UI Media Player](https://base-ui.com/react/components/media-player)
 */
export function MediaPlayerSeekBuffered(componentProps: MediaPlayerSeekBuffered.Props) {
  const orientation = useSliderOrientation()
  return usePart(
    useMediaPlayerInstance('SeekBuffered'),
    'seekBuffered',
    { ...componentProps, orientation } as UsePartProps,
    'div',
  )
}

export interface MediaPlayerSeekBufferedState {}

export interface MediaPlayerSeekBufferedProps extends BaseUIComponentProps<
  'div',
  MediaPlayerSeekBufferedState
> {}

export namespace MediaPlayerSeekBuffered {
  export type State = MediaPlayerSeekBufferedState
  export type Props = MediaPlayerSeekBufferedProps
}
