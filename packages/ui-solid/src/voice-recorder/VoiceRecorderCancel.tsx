import type { JSX } from '@solidjs/web'
import { useVoiceRecorderButton } from './VoiceRecorderButton'
import type { VoiceRecorderButtonProps, VoiceRecorderButtonState } from './VoiceRecorderButton'

/**
 * Discards the recording, in progress or finished.
 * Renders a `<button>` element.
 *
 * Documentation: [Base UI Voice Recorder](https://base-ui.com/react/components/voice-recorder)
 */
export function VoiceRecorderCancel(props: VoiceRecorderCancelProps): JSX.Element {
  return useVoiceRecorderButton(props, 'cancel')
}

export interface VoiceRecorderCancelState extends VoiceRecorderButtonState {}

export interface VoiceRecorderCancelProps extends VoiceRecorderButtonProps {}

export namespace VoiceRecorderCancel {
  export type State = VoiceRecorderCancelState
  export type Props = VoiceRecorderCancelProps
}
