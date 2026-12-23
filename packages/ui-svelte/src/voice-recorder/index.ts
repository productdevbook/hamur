export * as VoiceRecorder from './parts/index.parts'
export type {
  VoiceRecorderRootProps,
  VoiceRecorderRootState,
  VoiceRecorderTriggerProps,
  VoiceRecorderTriggerState,
  VoiceRecorderPauseProps,
  VoiceRecorderPauseState,
  VoiceRecorderCancelProps,
  VoiceRecorderCancelState,
  VoiceRecorderTimeProps,
  VoiceRecorderTimeState,
  VoiceRecorderWaveformProps,
  VoiceRecorderWaveformState,
  VoiceRecorderAudioProps,
  VoiceRecorderAudioState,
  VoiceRecorderErrorProps,
  VoiceRecorderErrorState,
  VoiceRecorderStatusProps,
  VoiceRecorderStatusState,
  VoiceRecorderRootActions,
  VoiceRecorderRootChangeEventReason,
  VoiceRecorderRootChangeEventDetails,
  VoiceRecorderRootLabels,
} from './types'

export { DEFAULT_VOICE_RECORDER_LABELS } from '@hamur/ui-core'
export type { VoiceRecording, VoiceRecorderMode, VoiceRecorderTimeType } from '@hamur/ui-core'
