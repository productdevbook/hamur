'use client'
import * as React from 'react'
import type { VoiceRecorderTimeType } from '@hamur/ui-core'
import { getVoiceRecorderPartTime } from '@hamur/ui-dom/voice-recorder'
import type { VoiceRecorderOptions, VoiceRecorderView } from '@hamur/ui-dom/voice-recorder'
import type { BaseUIComponentProps } from '../../internals/types'
import { usePart, useSelect } from '../../internals/primitive'
import type { UsePartProps } from '../../internals/primitive'
import { useVoiceRecorderInstance, voiceRecorderParts } from '../root/VoiceRecorderRoot'
import type { VoiceRecorderRootState } from '../root/VoiceRecorderRoot'

const selector =
  (type: VoiceRecorderTimeType, text: 'spoken' | 'drawn') =>
  (state: VoiceRecorderView, options: VoiceRecorderOptions) =>
    getVoiceRecorderPartTime(state, options, type)[text]

const SELECTORS = {
  elapsed: { spoken: selector('elapsed', 'spoken'), drawn: selector('elapsed', 'drawn') },
  remaining: { spoken: selector('remaining', 'spoken'), drawn: selector('remaining', 'drawn') },
}

/**
 * The time recorded, or left: a visually hidden long form and the digits, hidden from assistive
 * technology. It is not announced as it changes. Renders a `<span>` element.
 *
 * Documentation: [Base UI Voice Recorder](https://base-ui.com/react/components/voice-recorder)
 */
export function VoiceRecorderTime(componentProps: VoiceRecorderTime.Props) {
  const instance = useVoiceRecorderInstance()
  const select = SELECTORS[componentProps.type ?? 'elapsed']
  const spoken = useSelect(instance, select.spoken)
  const drawn = useSelect(instance, select.drawn)
  const children = (
    <React.Fragment>
      <voiceRecorderParts.TimeSpoken>{spoken}</voiceRecorderParts.TimeSpoken>
      <voiceRecorderParts.TimeDrawn>{drawn}</voiceRecorderParts.TimeDrawn>
    </React.Fragment>
  )
  return usePart(instance, 'time', { ...componentProps, children } as UsePartProps, 'span')
}

export interface VoiceRecorderTimeState extends VoiceRecorderRootState {
  /**
   * Which time is shown.
   */
  type: VoiceRecorderTimeType
}

export interface VoiceRecorderTimeProps extends BaseUIComponentProps<
  'span',
  VoiceRecorderTimeState
> {
  /**
   * Which time to show: the time recorded, or the time left of `maxDuration`.
   * @default 'elapsed'
   */
  type?: VoiceRecorderTimeType | undefined
}

export namespace VoiceRecorderTime {
  export type State = VoiceRecorderTimeState
  export type Props = VoiceRecorderTimeProps
}
