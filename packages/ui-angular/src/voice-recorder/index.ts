import type { ChangeEventDetails } from '@hamur/ui-core'
import type {
  VoiceRecorderActions,
  VoiceRecorderChangeReason,
  VoiceRecorderLabels,
} from '@hamur/ui-core'
import {
  VoiceRecorderAudio,
  VoiceRecorderCancel,
  VoiceRecorderError,
  VoiceRecorderPause,
  VoiceRecorderRoot,
  VoiceRecorderStatus,
  VoiceRecorderTime,
  VoiceRecorderTrigger,
  VoiceRecorderWaveform,
} from './parts'

export {
  VoiceRecorderAudio,
  VoiceRecorderCancel,
  VoiceRecorderError,
  VoiceRecorderPause,
  VoiceRecorderRoot,
  VoiceRecorderStatus,
  VoiceRecorderTime,
  VoiceRecorderTrigger,
  VoiceRecorderWaveform,
}
export type {
  VoiceRecorderAudioState,
  VoiceRecorderCancelState,
  VoiceRecorderErrorState,
  VoiceRecorderPauseState,
  VoiceRecorderRootState,
  VoiceRecorderStatusState,
  VoiceRecorderTimeState,
  VoiceRecorderTriggerState,
  VoiceRecorderWaveformState,
} from './parts'
export { DEFAULT_VOICE_RECORDER_LABELS } from '@hamur/ui-core'
export type { VoiceRecording, VoiceRecorderMode, VoiceRecorderTimeType } from '@hamur/ui-core'

export type VoiceRecorderRootActions = VoiceRecorderActions
export type VoiceRecorderRootChangeEventReason = VoiceRecorderChangeReason
export type VoiceRecorderRootChangeEventDetails =
  ChangeEventDetails<VoiceRecorderRootChangeEventReason>
export type VoiceRecorderRootLabels = VoiceRecorderLabels

/** Every part of the voice recorder, for `imports: [VoiceRecorder]`. */
export const VoiceRecorder = [
  VoiceRecorderRoot,
  VoiceRecorderTrigger,
  VoiceRecorderPause,
  VoiceRecorderCancel,
  VoiceRecorderTime,
  VoiceRecorderWaveform,
  VoiceRecorderAudio,
  VoiceRecorderError,
  VoiceRecorderStatus,
] as const
