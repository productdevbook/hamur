import * as React from 'react'
import { InlineCompletion } from '@hamur/ui-react/inline-completion'
import { PromptInput } from '@hamur/ui-react/prompt-input'
import { play } from './_play'

const PHRASES = [
  'Thanks for the update, I will take a look today.',
  'Thanks for your patience while we look into it.',
  'Could you send me the steps to reproduce it?',
  'Could we move the call to Thursday afternoon?',
  'I have attached the notes from our meeting.',
]

function complete(value: string) {
  const start = value.split(/(?<=[.?!\n])\s*/).at(-1) ?? ''
  if (!start) return ''
  const match = PHRASES.find((phrase) => phrase.toLowerCase().startsWith(start.toLowerCase()))
  return match ? match.slice(start.length) : ''
}

export default function InlineCompletionPromptInputExample() {
  const [sent, setSent] = React.useState('')
  return (
    <div className="inline-completion-box">
      <InlineCompletion.Root
        className="inline-completion"
        {...play('Root', { suggestionAction: ({ value }: { value: string }) => complete(value) })}
      >
        <PromptInput.Root
          className="inline-completion-prompt"
          onSubmit={(message) => setSent(message.text)}
        >
          <PromptInput.Input
            className="inline-completion-field"
            aria-label="Message"
            placeholder="Ask anything"
            maxRows={6}
            {...play('Input')}
          />
          <PromptInput.Submit className="button">Send</PromptInput.Submit>
        </PromptInput.Root>
        <InlineCompletion.Ghost className="inline-completion-ghost" {...play('Ghost')} />
        <InlineCompletion.Accept className="inline-completion-accept" {...play('Accept')}>
          Accept
        </InlineCompletion.Accept>
      </InlineCompletion.Root>
      <p className="muted">{sent ? `Sent: ${sent}` : 'Start with “Thanks” or “Could”. Tab takes the suggestion, Enter sends what is typed.'}</p>
    </div>
  )
}
