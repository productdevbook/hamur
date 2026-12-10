import { merge, omit } from 'solid-js'
import { getMediaPlayerSeekValueText } from '@hamur/ui-core'
import { getMediaPlayerSeekValues } from '@hamur/ui-dom'
import { SliderThumb } from '../slider/SliderThumb'
import type { SliderThumbProps, SliderThumbState } from '../slider/SliderThumb'
import { useMediaPlayerView } from './MediaPlayerRoot'

/**
 * The seek bar's thumb, with a native `<input type="range">` named "Seek" whose value text is
 * "{current} of {duration}". Renders a `<div>` element.
 *
 * Documentation: [Base UI Media Player](https://base-ui.com/react/components/media-player)
 */
export function MediaPlayerSeekThumb(props: MediaPlayerSeekThumbProps) {
  const view = useMediaPlayerView('SeekThumb')

  const own: SliderThumbProps = {
    get 'aria-label'() {
      return props['aria-label'] ?? (props['aria-labelledby'] ? undefined : view.labels().seek)
    },
    get 'aria-valuetext'() {
      return (
        props['aria-valuetext'] ??
        getMediaPlayerSeekValueText({
          currentTime: getMediaPlayerSeekValues(view.snapshot()).shownTime,
          duration: view.snapshot().duration,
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

export interface MediaPlayerSeekThumbState extends SliderThumbState {}

export interface MediaPlayerSeekThumbProps extends SliderThumbProps {}

export namespace MediaPlayerSeekThumb {
  export type State = MediaPlayerSeekThumbState
  export type Props = MediaPlayerSeekThumbProps
}
