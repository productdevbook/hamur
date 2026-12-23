import { createSignal, Show } from 'solid-js'
import { Field } from '@hamur/ui-solid/field'
import { Form } from '@hamur/ui-solid/form'
import { VoiceRecorder } from '@hamur/ui-solid/voice-recorder'

function describe(form: HTMLFormElement) {
  const file = new FormData(form).get('message') as File
  return `message=${file.name} (${file.size} bytes, ${file.type})`
}

export default function VoiceRecorderFormExample() {
  const [sent, setSent] = createSignal('')
  return (
    <Form
      class="stack"
      onFormSubmit={(_values, details) =>
        setSent(describe(details.event.target as HTMLFormElement))
      }
      onReset={() => setSent('')}
    >
      <Field.Root name="message" class="field">
        <Field.Label>Voice message</Field.Label>
        <VoiceRecorder.Root class="voice-recorder" maxDuration={120} required>
          <div class="voice-recorder-bar">
            <VoiceRecorder.Trigger class="voice-recorder-button">
              <svg class="voice-recorder-icon-record" viewBox="0 0 24 24" aria-hidden="true">
                <circle cx="12" cy="12" r="6" />
              </svg>
              <svg class="voice-recorder-icon-stop" viewBox="0 0 24 24" aria-hidden="true">
                <path d="M7 7h10v10H7z" />
              </svg>
            </VoiceRecorder.Trigger>
            <VoiceRecorder.Pause class="voice-recorder-button">
              <svg class="voice-recorder-icon-pause" viewBox="0 0 24 24" aria-hidden="true">
                <path d="M8 5v14M16 5v14" />
              </svg>
              <svg class="voice-recorder-icon-resume" viewBox="0 0 24 24" aria-hidden="true">
                <path d="M7 5v14l11-7z" />
              </svg>
            </VoiceRecorder.Pause>
            <VoiceRecorder.Cancel class="voice-recorder-button">
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="M6 6l12 12M18 6 6 18" />
              </svg>
            </VoiceRecorder.Cancel>
            <VoiceRecorder.Waveform class="voice-recorder-waveform" />
            <VoiceRecorder.Time class="voice-recorder-time" />
          </div>
          <VoiceRecorder.Error class="voice-recorder-error" />
          <VoiceRecorder.Status />
        </VoiceRecorder.Root>
        <Field.Description class="muted">
          Up to two minutes. The form sends the recording as a file.
        </Field.Description>
        <Field.Error class="voice-recorder-error" match="valueMissing">
          Record a message before you send.
        </Field.Error>
      </Field.Root>
      <div class="row">
        <button class="button" type="reset">
          Reset
        </button>
        <button class="button" type="submit">
          Send
        </button>
      </div>
      <Show when={sent()}>
        <pre class="voice-recorder-output">{sent()}</pre>
      </Show>
    </Form>
  )
}
