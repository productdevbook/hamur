import * as React from 'react'
import { PromptInput } from '@hamur/ui-react/prompt-input'
import { VoiceRecorder } from '@hamur/ui-react/voice-recorder'

function describe(message: { text: string; files: File[] }) {
  const names = message.files.map((file) => file.name).join(', ')
  return names ? `${message.text || '(no text)'} with ${names}` : message.text
}

export default function VoiceRecorderPromptInputExample() {
  const [sent, setSent] = React.useState('Nothing sent yet')
  return (
    <div className="stack">
      <PromptInput.Root
        className="voice-recorder-composer"
        onSubmit={(message) => setSent(`Sent: ${describe(message)}`)}
      >
        <VoiceRecorder.Root className="voice-recorder">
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
        <div className="voice-recorder-entry">
          <PromptInput.Input className="voice-recorder-textarea" aria-label="Message" />
          <PromptInput.Submit className="button">Send</PromptInput.Submit>
        </div>
      </PromptInput.Root>
      <p className="muted">{sent}</p>
    </div>
  )
}
