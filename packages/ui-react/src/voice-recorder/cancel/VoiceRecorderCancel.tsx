'use client'
import { useVoiceRecorderButton } from '../utils/useVoiceRecorderButton'
import type {
  VoiceRecorderButtonProps,
  VoiceRecorderButtonState,
} from '../utils/useVoiceRecorderButton'

/**
 * Discards the recording, in progress or finished.
 * Renders a `<button>` element.
 *
 * Documentation: [Base UI Voice Recorder](https://base-ui.com/react/components/voice-recorder)
 */
export function VoiceRecorderCancel(componentProps: VoiceRecorderCancel.Props) {
  return useVoiceRecorderButton(componentProps, 'cancel')
}

export interface VoiceRecorderCancelState extends VoiceRecorderButtonState {}

export interface VoiceRecorderCancelProps extends VoiceRecorderButtonProps {}

export namespace VoiceRecorderCancel {
  export type State = VoiceRecorderCancelState
  export type Props = VoiceRecorderCancelProps
}
