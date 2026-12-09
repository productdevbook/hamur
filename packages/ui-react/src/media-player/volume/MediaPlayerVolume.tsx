'use client'
import * as React from 'react'
import { getMediaPlayerVolumeValues } from '@hamur/ui-dom'
import { SliderRoot } from '../../slider/root/SliderRoot'
import { useMediaPlayerView } from '../root/MediaPlayerRoot'
import { omitSliderValueProps } from '../seek/MediaPlayerSeek'
import type { MediaPlayerSeekProps } from '../seek/MediaPlayerSeek'

/**
 * The volume slider: Slider's Root from 0 to 1, at 0 while muted. Disabled with
 * `data-unavailable` where the volume cannot be set. Renders a `<div>` element.
 *
 * Documentation: [Base UI Media Player](https://base-ui.com/react/components/media-player)
 */
export const MediaPlayerVolume = React.forwardRef(function MediaPlayerVolume(
  componentProps: MediaPlayerVolume.Props,
  forwardedRef: React.ForwardedRef<HTMLDivElement>,
) {
  const {
    onValueChange,
    disabled: disabledProp = false,
    orientation = 'horizontal',
    step = 0.05,
    largeStep = 0.1,
    thumbAlignment = 'center',
    ...sliderProps
  } = omitSliderValueProps(componentProps)
  const { controller, snapshot, disabled: rootDisabled } = useMediaPlayerView('Volume')
  const { value, unavailable, off } = getMediaPlayerVolumeValues(snapshot)

  return (
    <SliderRoot<number>
      ref={forwardedRef}
      {...sliderProps}
      {...(unavailable ? { 'data-unavailable': '' } : undefined)}
      orientation={orientation}
      step={step}
      largeStep={largeStep}
      thumbAlignment={thumbAlignment}
      min={0}
      max={1}
      value={value}
      disabled={disabledProp || rootDisabled || off}
      onValueChange={(next, eventDetails) => {
        onValueChange?.(next, eventDetails)
        if (!eventDetails.isCanceled) {
          controller().changeVolume(next, eventDetails.reason, eventDetails.event)
        }
      }}
    />
  )
})

export interface MediaPlayerVolumeState extends SliderRoot.State {}

export interface MediaPlayerVolumeProps extends Omit<MediaPlayerSeekProps, 'step' | 'largeStep'> {
  /**
   * The granularity with which the volume changes with the arrow keys and a pointer.
   * @default 0.05
   */
  step?: number | undefined
  /**
   * The volume change with Shift and an arrow key, or with Page Up and Page Down.
   * @default 0.1
   */
  largeStep?: number | undefined
}

export namespace MediaPlayerVolume {
  export type State = MediaPlayerVolumeState
  export type Props = MediaPlayerVolumeProps
  export type ChangeEventReason = SliderRoot.ChangeEventReason
  export type ChangeEventDetails = SliderRoot.ChangeEventDetails
  export type CommitEventReason = SliderRoot.CommitEventReason
  export type CommitEventDetails = SliderRoot.CommitEventDetails
}
