'use client'
import * as React from 'react'
import { getMediaPlayerSeekValueText } from '@hamur/ui-core'
import { getMediaPlayerSeekValues } from '@hamur/ui-dom'
import { SliderThumb } from '../../slider/thumb/SliderThumb'
import { useMediaPlayerView } from '../root/MediaPlayerRoot'

/**
 * The seek bar's thumb, with a native `<input type="range">` named "Seek" whose value text is
 * "{current} of {duration}". Renders a `<div>` element.
 *
 * Documentation: [Base UI Media Player](https://base-ui.com/react/components/media-player)
 */
export const MediaPlayerSeekThumb = React.forwardRef(function MediaPlayerSeekThumb(
  componentProps: MediaPlayerSeekThumb.Props,
  forwardedRef: React.ForwardedRef<HTMLDivElement>,
) {
  const {
    'aria-label': ariaLabel,
    'aria-labelledby': ariaLabelledBy,
    disabled = false,
    ...thumbProps
  } = componentProps
  const { snapshot, labels, locale } = useMediaPlayerView('SeekThumb')
  const valueText = getMediaPlayerSeekValueText({
    currentTime: getMediaPlayerSeekValues(snapshot).shownTime,
    duration: snapshot.duration,
    labels,
    locale,
  })

  return (
    <SliderThumb
      ref={forwardedRef}
      aria-label={ariaLabel ?? (ariaLabelledBy ? undefined : labels.seek)}
      aria-labelledby={ariaLabelledBy}
      aria-valuetext={valueText}
      disabled={disabled}
      {...thumbProps}
    />
  )
})

export interface MediaPlayerSeekThumbState extends SliderThumb.State {}

export interface MediaPlayerSeekThumbProps extends SliderThumb.Props {}

export namespace MediaPlayerSeekThumb {
  export type State = MediaPlayerSeekThumbState
  export type Props = MediaPlayerSeekThumbProps
}
