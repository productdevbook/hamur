import { Field } from '@hamur/ui-react/field'
import { InlineCompletion } from '@hamur/ui-react/inline-completion'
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

export default function InlineCompletionExample() {
  return (
    <Field.Root name="reply" className="field inline-completion-box">
      <Field.Label>Reply</Field.Label>
      <InlineCompletion.Root
        className="inline-completion"
        {...play('Root', { suggestionAction: ({ value }: { value: string }) => complete(value) })}
      >
        <InlineCompletion.Input
          className="inline-completion-field"
          minRows={3}
          maxRows={8}
          {...play('Input')}
        />
        <InlineCompletion.Ghost className="inline-completion-ghost" {...play('Ghost')} />
        <InlineCompletion.Accept className="inline-completion-accept" {...play('Accept')}>
          Accept
        </InlineCompletion.Accept>
      </InlineCompletion.Root>
      <Field.Description className="muted">
        Start with “Thanks” or “Could”. Tab takes the suggestion, Ctrl or Cmd with → one word, Escape hides it.
      </Field.Description>
    </Field.Root>
  )
}
