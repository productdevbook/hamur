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
} from '@hamur/ui/react/voice-recorder'

export default function VoiceRecorderDemo() {
  return (
    <VoiceRecorder className="w-96 max-w-full" aria-label="Voice note">
      <VoiceRecorderTrigger>
        <svg viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
          <circle cx="8" cy="8" r="6" />
        </svg>
        <svg viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
          <path d="M3 3h10v10H3z" />
        </svg>
      </VoiceRecorderTrigger>
      <VoiceRecorderPause>
        <svg viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
          <path d="M3 2h4v12H3zM9 2h4v12H9z" />
        </svg>
        <svg viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
          <path d="M4 2l10 6-10 6z" />
        </svg>
      </VoiceRecorderPause>
      <VoiceRecorderCancel>
        <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" aria-hidden="true">
          <path d="M3 3l10 10M13 3L3 13" />
        </svg>
      </VoiceRecorderCancel>
      <VoiceRecorderWaveform />
      <VoiceRecorderTime />
      <VoiceRecorderAudio controls aria-label="Your recording" />
      <VoiceRecorderError />
      <VoiceRecorderStatus />
    </VoiceRecorder>
  )
}
