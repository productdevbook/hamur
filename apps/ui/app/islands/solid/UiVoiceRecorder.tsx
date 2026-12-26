import {
  VoiceRecorder,
  VoiceRecorderAudio,
  VoiceRecorderCancel,
  VoiceRecorderError,
  VoiceRecorderPause,
  VoiceRecorderStatus,
  VoiceRecorderTime,
  VoiceRecorderTrigger,
  VoiceRecorderWaveform,
} from '@hamur/ui/solid/voice-recorder'

export default function VoiceRecorderDemo() {
  return (
    <VoiceRecorder class="w-96 max-w-full" aria-label="Voice note">
      <VoiceRecorderTrigger />
      <VoiceRecorderPause />
      <VoiceRecorderCancel />
      <VoiceRecorderWaveform />
      <VoiceRecorderTime />
      <VoiceRecorderAudio controls aria-label="Your recording" />
      <VoiceRecorderError />
      <VoiceRecorderStatus />
    </VoiceRecorder>
  )
}
