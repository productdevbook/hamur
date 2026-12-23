import type { JSX } from '@solidjs/web'
import { useVoiceRecorderButton } from './VoiceRecorderButton'
import type { VoiceRecorderButtonProps, VoiceRecorderButtonState } from './VoiceRecorderButton'

/**
 * Pauses the recording and resumes it.
 * Renders a `<button>` element.
 *
 * Documentation: [Base UI Voice Recorder](https://base-ui.com/react/components/voice-recorder)
 */
export function VoiceRecorderPause(props: VoiceRecorderPauseProps): JSX.Element {
  return useVoiceRecorderButton(props, 'pause')
}

export interface VoiceRecorderPauseState extends VoiceRecorderButtonState {}

export interface VoiceRecorderPauseProps extends VoiceRecorderButtonProps {}

export namespace VoiceRecorderPause {
  export type State = VoiceRecorderPauseState
  export type Props = VoiceRecorderPauseProps
}
