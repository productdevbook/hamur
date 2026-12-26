import { Component } from '@angular/core'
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
} from '@hamur/ui/angular/voice-recorder/voice-recorder'

@Component({
  selector: 'ui-voice-recorder-demo',
  imports: [
    VoiceRecorder,
    VoiceRecorderAudio,
    VoiceRecorderCancel,
    VoiceRecorderError,
    VoiceRecorderPause,
    VoiceRecorderStatus,
    VoiceRecorderTime,
    VoiceRecorderTrigger,
    VoiceRecorderWaveform,
  ],
  template: `
    <div uiVoiceRecorder class="w-96 max-w-full" aria-label="Voice note">
      <button uiVoiceRecorderTrigger>
        <svg viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
          <circle cx="8" cy="8" r="6" />
        </svg>
        <svg viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
          <path d="M3 3h10v10H3z" />
        </svg>
      </button>
      <button uiVoiceRecorderPause>
        <svg viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
          <path d="M3 2h4v12H3zM9 2h4v12H9z" />
        </svg>
        <svg viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
          <path d="M4 2l10 6-10 6z" />
        </svg>
      </button>
      <button uiVoiceRecorderCancel>
        <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" aria-hidden="true">
          <path d="M3 3l10 10M13 3L3 13" />
        </svg>
      </button>
      <svg uiVoiceRecorderWaveform></svg>
      <span uiVoiceRecorderTime></span>
      <audio uiVoiceRecorderAudio controls aria-label="Your recording"></audio>
      <div uiVoiceRecorderError></div>
      <div uiVoiceRecorderStatus></div>
    </div>
  `,
})
export default class Example {}
