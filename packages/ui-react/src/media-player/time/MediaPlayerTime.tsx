'use client'
import * as React from 'react'
import type { MediaPlayerTimeType } from '@hamur/ui-core'
import { getMediaPlayerTimeText } from '@hamur/ui-dom/media-player-primitive'
import type { BaseUIComponentProps } from '../../internals/types'
import { usePart } from '../../internals/primitive'
import type { UsePartProps } from '../../internals/primitive'
import { mediaPlayerParts, useMediaPlayerInstance } from '../root/MediaPlayerRoot'

/**
 * The current time, the duration or the time remaining: the digits, hidden from assistive
 * technology, and a visually hidden long form. Renders a `<time>` element.
 *
 * Documentation: [Base UI Media Player](https://base-ui.com/react/components/media-player)
 */
export function MediaPlayerTime(componentProps: MediaPlayerTime.Props) {
  const instance = useMediaPlayerInstance('Time')
  const type = componentProps.type ?? 'current'
  const parts = getMediaPlayerTimeText(instance.state as never, instance.options as never, type)
  const children = (
    <React.Fragment>
      <mediaPlayerParts.TimeSpoken>{parts.spoken}</mediaPlayerParts.TimeSpoken>
      <mediaPlayerParts.TimeDrawn>{parts.drawn}</mediaPlayerParts.TimeDrawn>
    </React.Fragment>
  )
  return usePart(instance, 'time', { ...componentProps, children } as UsePartProps, 'time')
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

export interface MediaPlayerTimeProps extends BaseUIComponentProps<'time', MediaPlayerTimeState> {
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
