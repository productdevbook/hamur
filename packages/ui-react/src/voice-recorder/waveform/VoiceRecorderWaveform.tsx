'use client'
import * as React from 'react'
import { getVoiceRecorderViewStatus, getVoiceRecorderWaveform } from '@hamur/ui-dom/voice-recorder'
import type { VoiceRecorderOptions, VoiceRecorderView } from '@hamur/ui-dom/voice-recorder'
import type { BaseUIComponentProps } from '../../internals/types'
import { usePart, useSelect } from '../../internals/primitive'
import type { UsePartProps } from '../../internals/primitive'
import { useVoiceRecorderInstance } from '../root/VoiceRecorderRoot'
import type { VoiceRecorderRootState } from '../root/VoiceRecorderRoot'

const selectLevels = (state: VoiceRecorderView) => state.levels
const selectValue = (state: VoiceRecorderView) => state.value
const selectBars = (_: VoiceRecorderView, options: VoiceRecorderOptions) => options.bars

/**
 * The levels as bars in the current text color: live while recording, then those of the recording.
 * Hidden from assistive technology. Renders an `<svg>` element.
 *
 * Documentation: [Base UI Voice Recorder](https://base-ui.com/react/components/voice-recorder)
 */
export function VoiceRecorderWaveform(componentProps: VoiceRecorderWaveform.Props) {
  const instance = useVoiceRecorderInstance()
  useSelect(instance, selectLevels)
  useSelect(instance, selectValue)
  useSelect(instance, selectBars)
  useSelect(instance, getVoiceRecorderViewStatus)
  const bars = getVoiceRecorderWaveform(
    instance.state as VoiceRecorderView,
    instance.options as VoiceRecorderOptions,
  )
  const children = (
    <React.Fragment>
      {bars.map((bar, index) => (
        <rect key={index} {...bar} />
      ))}
      {componentProps.children}
    </React.Fragment>
  )
  return usePart(instance, 'waveform', { ...componentProps, children } as UsePartProps, 'svg')
}

export interface VoiceRecorderWaveformState extends VoiceRecorderRootState {}

export interface VoiceRecorderWaveformProps extends BaseUIComponentProps<
  'svg',
  VoiceRecorderWaveformState
> {}

export namespace VoiceRecorderWaveform {
  export type State = VoiceRecorderWaveformState
  export type Props = VoiceRecorderWaveformProps
}
