import { createSignal } from 'solid-js'
import { InlineCompletion } from '@hamur/ui-solid/inline-completion'
import { PromptInput } from '@hamur/ui-solid/prompt-input'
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
  const [sent, setSent] = createSignal('')
  return (
    <div class="inline-completion-box">
      <InlineCompletion.Root
        class="inline-completion"
        {...play('Root', { suggestionAction: ({ value }: { value: string }) => complete(value) })}
      >
        <PromptInput.Root
          class="inline-completion-prompt"
          onSubmit={(message: { text: string }) => setSent(message.text)}
        >
          <PromptInput.Input
            class="inline-completion-field"
            aria-label="Message"
            placeholder="Ask anything"
            maxRows={6}
            {...play('Input')}
          />
          <PromptInput.Submit class="button">Send</PromptInput.Submit>
        </PromptInput.Root>
        <InlineCompletion.Ghost class="inline-completion-ghost" {...play('Ghost')} />
        <InlineCompletion.Accept class="inline-completion-accept" {...play('Accept')}>
          Accept
        </InlineCompletion.Accept>
      </InlineCompletion.Root>
      <p class="muted">{sent() ? `Sent: ${sent()}` : 'Start with “Thanks” or “Could”. Tab takes the suggestion, Enter sends what is typed.'}</p>
    </div>
  )
}
