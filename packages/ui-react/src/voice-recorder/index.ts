export * as VoiceRecorder from './index.parts'

export type * from './root/VoiceRecorderRoot'
export type * from './trigger/VoiceRecorderTrigger'
export type * from './pause/VoiceRecorderPause'
export type * from './cancel/VoiceRecorderCancel'
export type * from './time/VoiceRecorderTime'
export type * from './waveform/VoiceRecorderWaveform'
export type * from './audio/VoiceRecorderAudio'
export type * from './error/VoiceRecorderError'
export type * from './status/VoiceRecorderStatus'

export { DEFAULT_VOICE_RECORDER_LABELS } from '@hamur/ui-core'
export type { VoiceRecording, VoiceRecorderMode, VoiceRecorderTimeType } from '@hamur/ui-core'
