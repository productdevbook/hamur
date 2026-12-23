import { merge } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type { VoiceRecorderError as VoiceRecorderErrorCode } from '@hamur/ui-core'
import { getVoiceRecorderErrorText } from '@hamur/ui-dom/voice-recorder'
import type { PartProps } from '../internals/Element'
import { usePart, useSelect } from '../internals/primitive'
import type { UsePartProps } from '../internals/primitive'
import { useVoiceRecorderInstance } from './VoiceRecorderRoot'

/**
 * What went wrong, as an alert, only while there is an error; the children or the label of the
 * error. Renders a `<div>` element.
 *
 * Documentation: [Base UI Voice Recorder](https://base-ui.com/react/components/voice-recorder)
 */
export function VoiceRecorderError(props: VoiceRecorderErrorProps): JSX.Element {
  const instance = useVoiceRecorderInstance()
  const text = useSelect(instance, getVoiceRecorderErrorText)
  return usePart(
    instance,
    'error',
    merge(props, {
      get children() {
        return props.children ?? text()
      },
    }) as UsePartProps,
    'div',
  )
}

export interface VoiceRecorderErrorState {
  /**
   * The error.
   */
  error: VoiceRecorderErrorCode | null
}

export interface VoiceRecorderErrorProps
  extends
    PartProps<VoiceRecorderErrorState>,
    Omit<JSX.HTMLAttributes<HTMLDivElement>, 'class' | 'style' | 'ref' | 'children'> {}

export namespace VoiceRecorderError {
  export type State = VoiceRecorderErrorState
  export type Props = VoiceRecorderErrorProps
}
