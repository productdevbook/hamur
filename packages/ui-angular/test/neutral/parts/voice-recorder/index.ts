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
} from '../../../../src/voice-recorder'
import type { PartDef } from '../../renderer'

export { DEFAULT_VOICE_RECORDER_LABELS } from '../../../../src/voice-recorder'

const part = (directive: PartDef['directive'], tag: string, outputs: PartDef['outputs'] = {}) =>
  ({ kind: 'part', directive, tag, outputs }) satisfies PartDef

export const VoiceRecorder = {
  Root: part(VoiceRecorderRoot, 'div', {
    onValueChange: ['valueChange', (event) => [event.value, event.details]],
    onStatusChange: ['statusChange', (event) => [event.value, event.details]],
    onError: ['error', (event) => [event.value, event.details]],
  }),
  Trigger: part(VoiceRecorderTrigger, 'button'),
  Pause: part(VoiceRecorderPause, 'button'),
  Cancel: part(VoiceRecorderCancel, 'button'),
  Time: part(VoiceRecorderTime, 'span'),
  Waveform: part(VoiceRecorderWaveform, 'svg'),
  Audio: part(VoiceRecorderAudio, 'audio'),
  Error: part(VoiceRecorderError, 'div'),
  Status: part(VoiceRecorderStatus, 'div'),
}
