import { createMemo, merge, omit } from 'solid-js'
import { getMediaPlayerVolumeValues } from '@hamur/ui-dom'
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
import { OMITTED } from './MediaPlayerSeek'
import type { MediaPlayerSeekProps } from './MediaPlayerSeek'

const OWN = [
  'onValueChange',
  'disabled',
  'orientation',
  'step',
  'largeStep',
  'thumbAlignment',
] as const

/**
 * The volume slider: Slider's Root from 0 to 1, at 0 while muted. Disabled with
 * `data-unavailable` where the volume cannot be set. Renders a `<div>` element.
 *
 * Documentation: [Base UI Media Player](https://base-ui.com/react/components/media-player)
 */
export function MediaPlayerVolume(props: MediaPlayerVolumeProps) {
  const view = useMediaPlayerView('Volume')
  const values = createMemo(() => getMediaPlayerVolumeValues(view.snapshot()))
  const own: SliderRootProps<number> & { 'data-unavailable'?: string | undefined } = {
    get 'data-unavailable'() {
      return values().unavailable ? '' : undefined
    },
    get orientation() {
      return props.orientation ?? 'horizontal'
    },
    get step() {
      return props.step ?? 0.05
    },
    get largeStep() {
      return props.largeStep ?? 0.1
    },
    get thumbAlignment() {
      return props.thumbAlignment ?? 'center'
    },
    min: 0,
    max: 1,
    get value() {
      return values().value
    },
    get disabled() {
      return (props.disabled ?? false) || view.disabled() || values().off
    },
    onValueChange(next, eventDetails) {
      props.onValueChange?.(next, eventDetails)
      if (!eventDetails.isCanceled) {
        view.controller().changeVolume(next, eventDetails.reason, eventDetails.event)
      }
    },
  }

  return (
    <SliderRoot<number> {...merge(omit(props as Record<string, any>, ...OMITTED, ...OWN), own)} />
  )
}

export interface MediaPlayerVolumeState extends SliderRootState {}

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
  export type ChangeEventReason = SliderRootChangeEventReason
  export type ChangeEventDetails = SliderRootChangeEventDetails
  export type CommitEventReason = SliderRootCommitEventReason
  export type CommitEventDetails = SliderRootCommitEventDetails
}
