import { useState } from 'react'
import { PromptInput, PromptInputInput, PromptInputSubmit } from '@hamur/ui/react/prompt-input'

export default function PromptInputDemo() {
  const [sent, setSent] = useState<string | null>(null)

  return (
    <div className="flex w-md max-w-full flex-col gap-2">
      <PromptInput submitAction={async (message: { text: string }) => setSent(message.text)}>
        <PromptInputInput aria-label="Message" placeholder="Ask anything" />
        <PromptInputSubmit />
      </PromptInput>
      <p className="text-sm text-muted-foreground" aria-live="polite">
        {sent ? `Sent: ${sent}` : 'Press Enter to send, Shift+Enter for a new line.'}
      </p>
    </div>
  )
}
