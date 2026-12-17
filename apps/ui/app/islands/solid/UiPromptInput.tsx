import { createSignal } from 'solid-js'
import { PromptInput, PromptInputInput, PromptInputSubmit } from '@hamur/ui/solid/prompt-input'

export default function PromptInputDemo() {
  const [sent, setSent] = createSignal<string | null>(null)

  return (
    <div class="flex w-md max-w-full flex-col gap-2">
      <PromptInput submitAction={async (message: { text: string }) => setSent(message.text)}>
        <PromptInputInput aria-label="Message" placeholder="Ask anything" />
        <PromptInputSubmit />
      </PromptInput>
      <p class="text-sm text-muted-foreground" aria-live="polite">
        {sent() ? `Sent: ${sent()}` : 'Press Enter to send, Shift+Enter for a new line.'}
      </p>
    </div>
  )
}
