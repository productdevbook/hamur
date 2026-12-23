'use client'
import { useVoiceRecorderButton } from '../utils/useVoiceRecorderButton'
import type {
  VoiceRecorderButtonProps,
  VoiceRecorderButtonState,
} from '../utils/useVoiceRecorderButton'

/**
 * A toggle button that starts recording and stops it. Its name stays the same.
 * Renders a `<button>` element.
 *
 * Documentation: [Base UI Voice Recorder](https://base-ui.com/react/components/voice-recorder)
 */
export function VoiceRecorderTrigger(componentProps: VoiceRecorderTrigger.Props) {
  return useVoiceRecorderButton(componentProps, 'trigger')
}

export interface VoiceRecorderTriggerState extends VoiceRecorderButtonState {}

export interface VoiceRecorderTriggerProps extends VoiceRecorderButtonProps {}

export namespace VoiceRecorderTrigger {
  export type State = VoiceRecorderTriggerState
  export type Props = VoiceRecorderTriggerProps
}
