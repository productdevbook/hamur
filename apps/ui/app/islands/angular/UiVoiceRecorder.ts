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
      <button uiVoiceRecorderTrigger></button>
      <button uiVoiceRecorderPause></button>
      <button uiVoiceRecorderCancel></button>
      <svg uiVoiceRecorderWaveform></svg>
      <span uiVoiceRecorderTime></span>
      <audio uiVoiceRecorderAudio controls aria-label="Your recording"></audio>
      <div uiVoiceRecorderError></div>
      <div uiVoiceRecorderStatus></div>
    </div>
  `,
})
export default class Example {}
