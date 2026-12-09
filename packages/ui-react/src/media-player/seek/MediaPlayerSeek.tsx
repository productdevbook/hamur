'use client'
import * as React from 'react'
import { getMediaPlayerSeekValues } from '@hamur/ui-dom'
import { SliderRoot } from '../../slider/root/SliderRoot'
import { useMediaPlayerView } from '../root/MediaPlayerRoot'

/**
 * The seek bar: Slider's Root with the current time as its value and the duration as its maximum.
 * Disabled until the duration is known and while there is an error. Renders a `<div>` element.
 *
 * Documentation: [Base UI Media Player](https://base-ui.com/react/components/media-player)
 */
export const MediaPlayerSeek = React.forwardRef(function MediaPlayerSeek(
  componentProps: MediaPlayerSeek.Props,
  forwardedRef: React.ForwardedRef<HTMLDivElement>,
) {
  const {
    onValueChange,
    onValueCommitted,
    disabled: disabledProp = false,
    orientation = 'horizontal',
    step = 1,
    largeStep = 10,
    thumbAlignment = 'center',
    ...sliderProps
  } = omitSliderValueProps(componentProps)
  const { controller, snapshot, disabled: rootDisabled } = useMediaPlayerView('Seek')
  const { available, max, value } = getMediaPlayerSeekValues(snapshot)

  return (
    <SliderRoot<number>
      ref={forwardedRef}
      {...sliderProps}
      orientation={orientation}
      step={step}
      largeStep={largeStep}
      thumbAlignment={thumbAlignment}
      min={0}
      max={max}
      value={value}
      disabled={disabledProp || rootDisabled || !available}
      onValueChange={(next, eventDetails) => {
        onValueChange?.(next, eventDetails)
        if (!eventDetails.isCanceled) {
          controller().changeSeek(next, eventDetails.reason)
        }
      }}
      onValueCommitted={(next, eventDetails) => {
        onValueCommitted?.(next, eventDetails)
        controller().commitSeek(next, eventDetails.reason)
      }}
    />
  )
})

const OMITTED = [
  'value',
  'defaultValue',
  'min',
  'max',
  'minStepsBetweenValues',
  'thumbCollisionBehavior',
  'name',
  'form',
  'format',
] as const

type OmittedProps = (typeof OMITTED)[number]

/** Row 24: the Slider props the media binds are not taken, even when passed untyped. */
export function omitSliderValueProps<Props extends object>(props: Props) {
  const result = { ...props } as Record<string, unknown>
  for (const key of OMITTED) {
    delete result[key]
  }
  return result as Omit<Props, OmittedProps>
}

export interface MediaPlayerSeekState extends SliderRoot.State {}

export interface MediaPlayerSeekProps extends Omit<SliderRoot.Props<number>, OmittedProps> {}

export namespace MediaPlayerSeek {
  export type State = MediaPlayerSeekState
  export type Props = MediaPlayerSeekProps
  export type ChangeEventReason = SliderRoot.ChangeEventReason
  export type ChangeEventDetails = SliderRoot.ChangeEventDetails
  export type CommitEventReason = SliderRoot.CommitEventReason
  export type CommitEventDetails = SliderRoot.CommitEventDetails
}
