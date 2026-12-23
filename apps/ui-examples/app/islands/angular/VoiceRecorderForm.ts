import { Component, signal } from '@angular/core'
import { Field } from '@hamur/ui-angular/field'
import { Form } from '@hamur/ui-angular/form'
import { VoiceRecorder } from '@hamur/ui-angular/voice-recorder'

function describe(form: HTMLFormElement) {
  const file = new FormData(form).get('message') as File
  return `message=${file.name} (${file.size} bytes, ${file.type})`
}

@Component({
  selector: 'voice-recorder-form-example',
  imports: [Field, Form, VoiceRecorder],
  template: `
    <form hamurForm class="stack" (formSubmit)="onFormSubmit($event.details.event)" (reset)="sent.set('')">
      <div hamurFieldRoot name="message" class="field">
        <label hamurFieldLabel>Voice message</label>
        <div hamurVoiceRecorderRoot class="voice-recorder" [maxDuration]="120" required>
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
        <p hamurFieldDescription class="muted">
          Up to two minutes. The form sends the recording as a file.
        </p>
        <div hamurFieldError class="voice-recorder-error" match="valueMissing">
          Record a message before you send.
        </div>
      </div>
      <div class="row">
        <button class="button" type="reset">Reset</button>
        <button class="button" type="submit">Send</button>
      </div>
      @if (sent()) {
        <pre class="voice-recorder-output">{{ sent() }}</pre>
      }
    </form>
  `,
})
export default class Example {
  sent = signal('')

  onFormSubmit(event: Event) {
    this.sent.set(describe(event.target as HTMLFormElement))
  }
}
