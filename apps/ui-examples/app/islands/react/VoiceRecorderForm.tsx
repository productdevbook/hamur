import * as React from 'react'
import { Field } from '@hamur/ui-react/field'
import { Form } from '@hamur/ui-react/form'
import { VoiceRecorder } from '@hamur/ui-react/voice-recorder'

function describe(form: HTMLFormElement) {
  const file = new FormData(form).get('message') as File
  return `message=${file.name} (${file.size} bytes, ${file.type})`
}

export default function VoiceRecorderFormExample() {
  const [sent, setSent] = React.useState('')
  return (
    <Form
      className="stack"
      onFormSubmit={(_values, details) =>
        setSent(describe(details.event.target as HTMLFormElement))
      }
      onReset={() => setSent('')}
    >
      <Field.Root name="message" className="field">
        <Field.Label>Voice message</Field.Label>
        <VoiceRecorder.Root className="voice-recorder" maxDuration={120} required>
          <div className="voice-recorder-bar">
            <VoiceRecorder.Trigger className="voice-recorder-button">
              <svg className="voice-recorder-icon-record" viewBox="0 0 24 24" aria-hidden="true">
                <circle cx="12" cy="12" r="6" />
              </svg>
              <svg className="voice-recorder-icon-stop" viewBox="0 0 24 24" aria-hidden="true">
                <path d="M7 7h10v10H7z" />
              </svg>
            </VoiceRecorder.Trigger>
            <VoiceRecorder.Pause className="voice-recorder-button">
              <svg className="voice-recorder-icon-pause" viewBox="0 0 24 24" aria-hidden="true">
                <path d="M8 5v14M16 5v14" />
              </svg>
              <svg className="voice-recorder-icon-resume" viewBox="0 0 24 24" aria-hidden="true">
                <path d="M7 5v14l11-7z" />
              </svg>
            </VoiceRecorder.Pause>
            <VoiceRecorder.Cancel className="voice-recorder-button">
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="M6 6l12 12M18 6 6 18" />
              </svg>
            </VoiceRecorder.Cancel>
            <VoiceRecorder.Waveform className="voice-recorder-waveform" />
            <VoiceRecorder.Time className="voice-recorder-time" />
          </div>
          <VoiceRecorder.Error className="voice-recorder-error" />
          <VoiceRecorder.Status />
        </VoiceRecorder.Root>
        <Field.Description className="muted">
          Up to two minutes. The form sends the recording as a file.
        </Field.Description>
        <Field.Error className="voice-recorder-error" match="valueMissing">
          Record a message before you send.
        </Field.Error>
      </Field.Root>
      <div className="row">
        <button className="button" type="reset">
          Reset
        </button>
        <button className="button" type="submit">
          Send
        </button>
      </div>
      {sent ? <pre className="voice-recorder-output">{sent}</pre> : null}
    </Form>
  )
}
