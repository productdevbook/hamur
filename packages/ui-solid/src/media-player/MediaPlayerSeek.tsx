import { createMemo, merge, omit } from 'solid-js'
import { getMediaPlayerSeekValues } from '@hamur/ui-dom'
import { SliderRoot } from '../slider/SliderRoot'
import type { SliderRootProps } from '../slider/SliderRoot'
import type {
  SliderRootChangeEventDetails,
  SliderRootChangeEventReason,
  SliderRootCommitEventDetails,
  SliderRootCommitEventReason,
  SliderRootState,
} from '../slider/context'
import { useMediaPlayerView } from './MediaPlayerRoot'

/** Row 24: the Slider props the media binds are not taken, even when passed untyped. */
export const OMITTED = [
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

const OWN = [
  'onValueChange',
  'onValueCommitted',
  'disabled',
  'orientation',
  'step',
  'largeStep',
  'thumbAlignment',
] as const

/**
 * The seek bar: Slider's Root with the current time as its value and the duration as its maximum.
 * Disabled until the duration is known and while there is an error. Renders a `<div>` element.
 *
 * Documentation: [Base UI Media Player](https://base-ui.com/react/components/media-player)
 */
export function MediaPlayerSeek(props: MediaPlayerSeekProps) {
  const view = useMediaPlayerView('Seek')
  const values = createMemo(() => getMediaPlayerSeekValues(view.snapshot()))
  const own: SliderRootProps<number> = {
    get orientation() {
      return props.orientation ?? 'horizontal'
    },
    get step() {
      return props.step ?? 1
    },
    get largeStep() {
      return props.largeStep ?? 10
    },
    get thumbAlignment() {
      return props.thumbAlignment ?? 'center'
    },
    min: 0,
    get max() {
      return values().max
    },
    get value() {
      return values().value
    },
    get disabled() {
      return (props.disabled ?? false) || view.disabled() || !values().available
    },
    onValueChange(next, eventDetails) {
      props.onValueChange?.(next, eventDetails)
      if (!eventDetails.isCanceled) {
        view.controller().changeSeek(next, eventDetails.reason)
      }
    },
    onValueCommitted(next, eventDetails) {
      props.onValueCommitted?.(next, eventDetails)
      view.controller().commitSeek(next, eventDetails.reason)
    },
  }

  return (
    <SliderRoot<number> {...merge(omit(props as Record<string, any>, ...OMITTED, ...OWN), own)} />
  )
}

export interface MediaPlayerSeekState extends SliderRootState {}

export interface MediaPlayerSeekProps extends Omit<SliderRootProps<number>, OmittedProps> {}

export namespace MediaPlayerSeek {
  export type State = MediaPlayerSeekState
  export type Props = MediaPlayerSeekProps
  export type ChangeEventReason = SliderRootChangeEventReason
  export type ChangeEventDetails = SliderRootChangeEventDetails
  export type CommitEventReason = SliderRootCommitEventReason
  export type CommitEventDetails = SliderRootCommitEventDetails
}
