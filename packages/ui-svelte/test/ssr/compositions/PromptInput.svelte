<script lang="ts">
  import { PromptInput } from '../../../src/prompt-input'
</script>

<PromptInput.Root history={['first']}>
  <PromptInput.Input aria-label="Message" placeholder="Ask anything" maxRows={6} />
  <PromptInput.Submit />
</PromptInput.Root>
<PromptInput.Root submitMode="mod-enter" status="streaming">
  <PromptInput.Input aria-label="Message" defaultValue="Draft" />
  <PromptInput.Submit>Stop</PromptInput.Submit>
</PromptInput.Root>
<p>after</p>
