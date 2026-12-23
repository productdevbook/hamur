'use client'
import { useVoiceRecorderButton } from '../utils/useVoiceRecorderButton'
import type {
  VoiceRecorderButtonProps,
  VoiceRecorderButtonState,
} from '../utils/useVoiceRecorderButton'

/**
 * Pauses the recording and resumes it.
 * Renders a `<button>` element.
 *
 * Documentation: [Base UI Voice Recorder](https://base-ui.com/react/components/voice-recorder)
 */
export function VoiceRecorderPause(componentProps: VoiceRecorderPause.Props) {
  return useVoiceRecorderButton(componentProps, 'pause')
}

export interface VoiceRecorderPauseState extends VoiceRecorderButtonState {}

export interface VoiceRecorderPauseProps extends VoiceRecorderButtonProps {}

export namespace VoiceRecorderPause {
  export type State = VoiceRecorderPauseState
  export type Props = VoiceRecorderPauseProps
}
