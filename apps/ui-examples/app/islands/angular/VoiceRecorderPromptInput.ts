import { Component, signal } from '@angular/core'
import { PromptInput } from '@hamur/ui-angular/prompt-input'
import { VoiceRecorder } from '@hamur/ui-angular/voice-recorder'

function describe(message: { text: string; files: File[] }) {
  const names = message.files.map((file) => file.name).join(', ')
  return names ? `${message.text || '(no text)'} with ${names}` : message.text
}

@Component({
  selector: 'voice-recorder-prompt-input-example',
  imports: [PromptInput, VoiceRecorder],
  template: `
    <div class="stack">
      <form hamurPromptInputRoot class="voice-recorder-composer" [onSubmit]="onSubmit">
        <div hamurVoiceRecorderRoot class="voice-recorder">
          <div class="voice-recorder-bar">
            <button hamurVoiceRecorderTrigger class="voice-recorder-button">
              <svg class="voice-recorder-icon-record" viewBox="0 0 24 24" aria-hidden="true">
                <circle cx="12" cy="12" r="6" />
              </svg>
              <svg class="voice-recorder-icon-stop" viewBox="0 0 24 24" aria-hidden="true">
                <path d="M7 7h10v10H7z" />
              </svg>
            </button>
            <button hamurVoiceRecorderPause class="voice-recorder-button">
              <svg class="voice-recorder-icon-pause" viewBox="0 0 24 24" aria-hidden="true">
                <path d="M8 5v14M16 5v14" />
              </svg>
              <svg class="voice-recorder-icon-resume" viewBox="0 0 24 24" aria-hidden="true">
                <path d="M7 5v14l11-7z" />
              </svg>
            </button>
            <button hamurVoiceRecorderCancel class="voice-recorder-button">
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="M6 6l12 12M18 6 6 18" />
              </svg>
            </button>
            <svg hamurVoiceRecorderWaveform class="voice-recorder-waveform"></svg>
            <span hamurVoiceRecorderTime class="voice-recorder-time"></span>
          </div>
          <div hamurVoiceRecorderError class="voice-recorder-error"></div>
          <div hamurVoiceRecorderStatus></div>
        </div>
        <div class="voice-recorder-entry">
          <textarea hamurPromptInputInput class="voice-recorder-textarea" aria-label="Message"></textarea>
          <button hamurPromptInputSubmit class="button">Send</button>
        </div>
      </form>
      <p class="muted">{{ sent() }}</p>
    </div>
  `,
})
export default class Example {
  sent = signal('Nothing sent yet')
  onSubmit = (message: { text: string; files: File[] }) => {
    this.sent.set(`Sent: ${describe(message)}`)
  }
}
