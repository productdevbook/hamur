'use client'
import * as React from 'react'
import { getMediaPlayerVolumeValueText } from '@hamur/ui-core'
import { SliderThumb } from '../../slider/thumb/SliderThumb'
import { useMediaPlayerView } from '../root/MediaPlayerRoot'

/**
 * The volume slider's thumb, with a native `<input type="range">` named "Volume" whose value
 * text is the locale's percent, or "Muted". Renders a `<div>` element.
 *
 * Documentation: [Base UI Media Player](https://base-ui.com/react/components/media-player)
 */
export const MediaPlayerVolumeThumb = React.forwardRef(function MediaPlayerVolumeThumb(
  componentProps: MediaPlayerVolumeThumb.Props,
  forwardedRef: React.ForwardedRef<HTMLDivElement>,
) {
  const {
    'aria-label': ariaLabel,
    'aria-labelledby': ariaLabelledBy,
    disabled = false,
    ...thumbProps
  } = componentProps
  const { snapshot, labels, locale } = useMediaPlayerView('VolumeThumb')
  const valueText = getMediaPlayerVolumeValueText({
    volume: snapshot.volume,
    muted: snapshot.muted,
    labels,
    locale,
  })

  return (
    <SliderThumb
      ref={forwardedRef}
      aria-label={ariaLabel ?? (ariaLabelledBy ? undefined : labels.volume)}
      aria-labelledby={ariaLabelledBy}
      aria-valuetext={valueText}
      disabled={disabled}
      {...thumbProps}
    />
  )
})

export interface MediaPlayerVolumeThumbState extends SliderThumb.State {}

export interface MediaPlayerVolumeThumbProps extends SliderThumb.Props {}

export namespace MediaPlayerVolumeThumb {
  export type State = MediaPlayerVolumeThumbState
  export type Props = MediaPlayerVolumeThumbProps
}
