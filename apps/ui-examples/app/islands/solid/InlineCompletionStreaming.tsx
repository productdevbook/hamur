import { createSignal, onCleanup } from 'solid-js'
import { InlineCompletion } from '@hamur/ui-solid/inline-completion'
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
  const [suggestion, setSuggestion] = createSignal('')
  let timer: ReturnType<typeof setTimeout> | undefined
  onCleanup(() => clearTimeout(timer))

  function stream(value: string) {
    clearTimeout(timer)
    const words = complete(value).match(/\s*\S+/g) ?? []
    let count = 0
    const step = () => {
      count += 1
      setSuggestion(words.slice(0, count).join(''))
      if (count < words.length) timer = setTimeout(step, 120)
    }
    if (words.length > 0) timer = setTimeout(step, 400)
  }

  return (
    <InlineCompletion.Root
      class="inline-completion inline-completion-box"
      suggestion={suggestion()}
      {...play('Root', {
        onSuggestionChange(next: string) {
          clearTimeout(timer)
          setSuggestion(next)
        },
      })}
    >
      <InlineCompletion.Input
        class="inline-completion-field"
        aria-label="Note"
        placeholder="Write a note"
        minRows={3}
        {...play('Input', {
          onInput: (event: Event) => stream((event.currentTarget as HTMLTextAreaElement).value),
        })}
      />
      <InlineCompletion.Ghost class="inline-completion-ghost" {...play('Ghost')} />
      <InlineCompletion.Accept class="inline-completion-accept" {...play('Accept')}>
        Accept
      </InlineCompletion.Accept>
    </InlineCompletion.Root>
  )
}
