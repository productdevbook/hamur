<script lang="ts">
  import {
    InlineCompletion,
    InlineCompletionAccept,
    InlineCompletionGhost,
    InlineCompletionInput,
  } from '@hamur/ui/svelte/inline-completion/index.js'
  const suggest = ({ value }: { value: string }) => {
    const phrase = 'Thanks for sending the draft.'
    return value && phrase.toLowerCase().startsWith(value.toLowerCase()) ? phrase.slice(value.length) : ''
  }
</script>

<div class="w-80 max-w-full space-y-2 text-sm">
  <p class="font-medium">Reply</p>
  <InlineCompletion suggestionAction={suggest}>
    <InlineCompletionInput aria-label="Reply" minRows={3} maxRows={6} placeholder="Start typing Thanks" />
    <InlineCompletionGhost />
    <InlineCompletionAccept>Accept</InlineCompletionAccept>
  </InlineCompletion>
</div>
