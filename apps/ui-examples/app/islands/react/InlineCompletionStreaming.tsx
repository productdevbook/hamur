import * as React from 'react'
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

export default function InlineCompletionStreamingExample() {
  const [suggestion, setSuggestion] = React.useState('')
  const timer = React.useRef<ReturnType<typeof setTimeout>>(undefined)
  React.useEffect(() => () => clearTimeout(timer.current), [])

  function stream(value: string) {
    clearTimeout(timer.current)
    const words = complete(value).match(/\s*\S+/g) ?? []
    let count = 0
    const step = () => {
      count += 1
      setSuggestion(words.slice(0, count).join(''))
      if (count < words.length) timer.current = setTimeout(step, 120)
    }
    if (words.length > 0) timer.current = setTimeout(step, 400)
  }

  return (
    <InlineCompletion.Root
      className="inline-completion inline-completion-box"
      suggestion={suggestion}
      {...play('Root', {
        onSuggestionChange(next: string) {
          clearTimeout(timer.current)
          setSuggestion(next)
        },
      })}
    >
      <InlineCompletion.Input
        className="inline-completion-field"
        aria-label="Note"
        placeholder="Write a note"
        minRows={3}
        {...play('Input', {
          onInput: (event: React.FormEvent<HTMLTextAreaElement>) =>
            stream(event.currentTarget.value),
        })}
      />
      <InlineCompletion.Ghost className="inline-completion-ghost" {...play('Ghost')} />
      <InlineCompletion.Accept className="inline-completion-accept" {...play('Accept')}>
        Accept
      </InlineCompletion.Accept>
    </InlineCompletion.Root>
  )
}
