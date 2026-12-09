import { createComponent, createMemo, merge } from 'solid-js'
import type { JSX } from '@solidjs/web'
import { getMediaPlayerTimeParts } from '@hamur/ui-core'
import type { MediaPlayerTimeType } from '@hamur/ui-core'
import type { PartProps } from '../internals/Element'
import { usePart } from '../internals/primitive'
import type { UsePartProps } from '../internals/primitive'
import { mediaPlayerParts, useMediaPlayerInstance, useMediaPlayerView } from './MediaPlayerRoot'

/**
 * The current time, the duration or the time remaining: the digits, hidden from assistive
 * technology, and a visually hidden long form. Renders a `<time>` element.
 *
 * Documentation: [Base UI Media Player](https://base-ui.com/react/components/media-player)
 */
export function MediaPlayerTime(props: MediaPlayerTimeProps): JSX.Element {
  const instance = useMediaPlayerInstance('Time')
  const view = useMediaPlayerView('Time')
  const type = () => props.type ?? 'current'
  const texts = createMemo(() => {
    const { currentTime, duration } = view.snapshot()
    return getMediaPlayerTimeParts({
      type: type(),
      currentTime,
      duration,
      labels: view.labels(),
      locale: view.locale(),
    })
  })
  return usePart(
    instance,
    'time',
    merge(props, {
      get children() {
        return [
          createComponent(mediaPlayerParts.TimeSpoken, {
            get children() {
              return texts().spoken
            },
          }),
          createComponent(mediaPlayerParts.TimeDrawn, {
            get children() {
              return texts().drawn
            },
          }),
        ]
      },
    }) as UsePartProps,
    'time',
  )
}

export interface MediaPlayerTimeState {
  /**
   * Which time is shown.
   */
  type: MediaPlayerTimeType
  /**
   * Whether the duration is unknown, so the time cannot be drawn.
   */
  unknown: boolean
}

export interface MediaPlayerTimeProps
  extends
    PartProps<MediaPlayerTimeState>,
    Omit<JSX.HTMLAttributes<HTMLElement>, 'class' | 'style' | 'ref' | 'children'> {
  /**
   * Which time to show: the current time, the duration or the time remaining.
   * @default 'current'
   */
  type?: MediaPlayerTimeType | undefined
}

export namespace MediaPlayerTime {
  export type State = MediaPlayerTimeState
  export type Props = MediaPlayerTimeProps
}
