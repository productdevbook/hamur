import { merge, omit } from 'solid-js'
import { getMediaPlayerVolumeValueText } from '@hamur/ui-core'
import { SliderThumb } from '../slider/SliderThumb'
import type { SliderThumbProps, SliderThumbState } from '../slider/SliderThumb'
import { useMediaPlayerView } from './MediaPlayerRoot'

/**
 * The volume slider's thumb, with a native `<input type="range">` named "Volume" whose value
 * text is the locale's percent, or "Muted". Renders a `<div>` element.
 *
 * Documentation: [Base UI Media Player](https://base-ui.com/react/components/media-player)
 */
export function MediaPlayerVolumeThumb(props: MediaPlayerVolumeThumbProps) {
  const view = useMediaPlayerView('VolumeThumb')

  const own: SliderThumbProps = {
    get 'aria-label'() {
      return props['aria-label'] ?? (props['aria-labelledby'] ? undefined : view.labels().volume)
    },
    get 'aria-valuetext'() {
      return (
        props['aria-valuetext'] ??
        getMediaPlayerVolumeValueText({
          volume: view.snapshot().volume,
          muted: view.snapshot().muted,
          labels: view.labels(),
          locale: view.locale(),
        })
      )
    },
    get disabled() {
      return props.disabled ?? false
    },
  }

  return <SliderThumb {...merge(omit(props, 'aria-label', 'aria-valuetext', 'disabled'), own)} />
}

export interface MediaPlayerVolumeThumbState extends SliderThumbState {}

export interface MediaPlayerVolumeThumbProps extends SliderThumbProps {}

export namespace MediaPlayerVolumeThumb {
  export type State = MediaPlayerVolumeThumbState
  export type Props = MediaPlayerVolumeThumbProps
}
