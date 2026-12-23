import type { JSX } from '@solidjs/web'
import { useVoiceRecorderButton } from './VoiceRecorderButton'
import type { VoiceRecorderButtonProps, VoiceRecorderButtonState } from './VoiceRecorderButton'

/**
 * A toggle button that starts recording and stops it. Its name stays the same.
 * Renders a `<button>` element.
 *
 * Documentation: [Base UI Voice Recorder](https://base-ui.com/react/components/voice-recorder)
 */
export function VoiceRecorderTrigger(props: VoiceRecorderTriggerProps): JSX.Element {
  return useVoiceRecorderButton(props, 'trigger')
}

export interface VoiceRecorderTriggerState extends VoiceRecorderButtonState {}

export interface VoiceRecorderTriggerProps extends VoiceRecorderButtonProps {}

export namespace VoiceRecorderTrigger {
  export type State = VoiceRecorderTriggerState
  export type Props = VoiceRecorderTriggerProps
}
