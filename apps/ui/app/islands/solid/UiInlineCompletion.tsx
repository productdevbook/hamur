import {
  InlineCompletion,
  InlineCompletionAccept,
  InlineCompletionGhost,
  InlineCompletionInput,
} from '@hamur/ui/solid/inline-completion'

const suggest = ({ value }: { value: string }) => {
  const phrase = 'Thanks for sending the draft.'
  return value && phrase.toLowerCase().startsWith(value.toLowerCase())
    ? phrase.slice(value.length)
    : ''
}
export default function InlineCompletionDemo() {
  return (
    <div class="w-80 max-w-full space-y-2 text-sm">
      <p class="font-medium">Reply</p>
      <InlineCompletion suggestionAction={suggest}>
        <InlineCompletionInput
          aria-label="Reply"
          minRows={3}
          maxRows={6}
          placeholder="Start typing Thanks"
        />
        <InlineCompletionGhost />
        <InlineCompletionAccept>Accept</InlineCompletionAccept>
      </InlineCompletion>
    </div>
  )
}
