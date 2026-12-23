import { createSignal } from 'solid-js'
import { PromptInput } from '@hamur/ui-solid/prompt-input'
import { VoiceRecorder } from '@hamur/ui-solid/voice-recorder'

function describe(message: { text: string; files: File[] }) {
  const names = message.files.map((file) => file.name).join(', ')
  return names ? `${message.text || '(no text)'} with ${names}` : message.text
}

export default function VoiceRecorderPromptInputExample() {
  const [sent, setSent] = createSignal('Nothing sent yet')
  return (
    <div class="stack">
      <PromptInput.Root
        class="voice-recorder-composer"
        onSubmit={(message) => setSent(`Sent: ${describe(message)}`)}
      >
        <VoiceRecorder.Root class="voice-recorder">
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
        <div class="voice-recorder-entry">
          <PromptInput.Input class="voice-recorder-textarea" aria-label="Message" />
          <PromptInput.Submit class="button">Send</PromptInput.Submit>
        </div>
      </PromptInput.Root>
      <p class="muted">{sent()}</p>
    </div>
  )
}
