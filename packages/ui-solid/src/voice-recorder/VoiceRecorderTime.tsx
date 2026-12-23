import { createComponent, createMemo, merge } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type { VoiceRecorderTimeType } from '@hamur/ui-core'
import { getVoiceRecorderPartTime } from '@hamur/ui-dom/voice-recorder'
import type { VoiceRecorderOptions, VoiceRecorderView } from '@hamur/ui-dom/voice-recorder'
import type { PartProps } from '../internals/Element'
import { usePart, useSelect } from '../internals/primitive'
import type { UsePartProps } from '../internals/primitive'
import { useVoiceRecorderInstance, voiceRecorderParts } from './VoiceRecorderRoot'
import type { VoiceRecorderRootState } from './VoiceRecorderRoot'

/**
 * The time recorded, or left: a visually hidden long form and the digits, hidden from assistive
 * technology. It is not announced as it changes. Renders a `<span>` element.
 *
 * Documentation: [Base UI Voice Recorder](https://base-ui.com/react/components/voice-recorder)
 */
export function VoiceRecorderTime(props: VoiceRecorderTimeProps): JSX.Element {
  const instance = useVoiceRecorderInstance()
  const read = (key: 'spoken' | 'drawn') =>
    useSelect(instance, (state: VoiceRecorderView, options: VoiceRecorderOptions) =>
      JSON.stringify([
        getVoiceRecorderPartTime(state, options, 'elapsed')[key],
        getVoiceRecorderPartTime(state, options, 'remaining')[key],
      ]),
    )
  const spoken = read('spoken')
  const drawn = read('drawn')
  const index = createMemo(() => (props.type === 'remaining' ? 1 : 0))
  return usePart(
    instance,
    'time',
    merge(props, {
      get children() {
        return [
          createComponent(voiceRecorderParts.TimeSpoken, {
            get children() {
              return (JSON.parse(spoken()) as string[])[index()]
            },
          }),
          createComponent(voiceRecorderParts.TimeDrawn, {
            get children() {
              return (JSON.parse(drawn()) as string[])[index()]
            },
          }),
        ]
      },
    }) as UsePartProps,
    'span',
  )
}

export interface VoiceRecorderTimeState extends VoiceRecorderRootState {
  /**
   * Which time is shown.
   */
  type: VoiceRecorderTimeType
}

export interface VoiceRecorderTimeProps
  extends
    PartProps<VoiceRecorderTimeState>,
    Omit<JSX.HTMLAttributes<HTMLSpanElement>, 'class' | 'style' | 'ref' | 'children'> {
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
