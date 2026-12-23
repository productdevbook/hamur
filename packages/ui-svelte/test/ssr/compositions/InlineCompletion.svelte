<script lang="ts">
  import { InlineCompletion } from '../../../src/inline-completion'
  import { PromptInput } from '../../../src/prompt-input'
</script>

<InlineCompletion.Root>
  <InlineCompletion.Input aria-label="Reply" defaultValue="Hello" />
  <InlineCompletion.Ghost />
  <InlineCompletion.Accept>Accept</InlineCompletion.Accept>
</InlineCompletion.Root>
<InlineCompletion.Root defaultSuggestion=" world">
  <PromptInput.Root>
    <PromptInput.Input aria-label="Message" />
  </PromptInput.Root>
  <InlineCompletion.Ghost />
</InlineCompletion.Root>
<p>after</p>
