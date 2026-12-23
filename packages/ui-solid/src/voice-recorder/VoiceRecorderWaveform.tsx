import { For, createMemo, merge } from 'solid-js'
import type { JSX } from '@solidjs/web'
import {
  getVoiceRecorderViewStatus,
  getVoiceRecorderWaveform,
  voiceRecorderTags,
} from '@hamur/ui-dom/voice-recorder'
import type { VoiceRecorderOptions, VoiceRecorderView } from '@hamur/ui-dom/voice-recorder'
import type { PartProps } from '../internals/Element'
import { usePart, useSelect } from '../internals/primitive'
import type { UsePartProps } from '../internals/primitive'
import { useVoiceRecorderInstance } from './VoiceRecorderRoot'
import type { VoiceRecorderRootState } from './VoiceRecorderRoot'

const selectLevels = (state: VoiceRecorderView) => state.levels
const selectValue = (state: VoiceRecorderView) => state.value
const selectBars = (_: unknown, options: VoiceRecorderOptions) => options.bars

/**
 * The levels as bars in the current text color: live while recording, then those of the recording.
 * Hidden from assistive technology. Renders an `<svg>` element.
 *
 * Documentation: [Base UI Voice Recorder](https://base-ui.com/react/components/voice-recorder)
 */
export function VoiceRecorderWaveform(props: VoiceRecorderWaveformProps): JSX.Element {
  const instance = useVoiceRecorderInstance()
  const levels = useSelect(instance, selectLevels)
  const value = useSelect(instance, selectValue)
  const count = useSelect(instance, selectBars)
  const status = useSelect(instance, getVoiceRecorderViewStatus)
  const bars = createMemo(() => {
    levels()
    value()
    count()
    status()
    return getVoiceRecorderWaveform(
      instance.state as VoiceRecorderView,
      instance.options as VoiceRecorderOptions,
    )
  })
  const children = () => (
    <>
      <For each={bars()} keyed={false}>
        {(bar) => <rect x={bar().x} y={bar().y} width={bar().width} height={bar().height} />}
      </For>
      {props.children}
    </>
  )
  return usePart(
    instance,
    'waveform',
    merge(props, { children }) as UsePartProps,
    voiceRecorderTags.waveform,
  )
}

export interface VoiceRecorderWaveformState extends VoiceRecorderRootState {}

export interface VoiceRecorderWaveformProps
  extends
    PartProps<VoiceRecorderWaveformState>,
    Omit<JSX.SvgSVGAttributes<SVGSVGElement>, 'class' | 'style' | 'ref' | 'children'> {}

export namespace VoiceRecorderWaveform {
  export type State = VoiceRecorderWaveformState
  export type Props = VoiceRecorderWaveformProps
}
