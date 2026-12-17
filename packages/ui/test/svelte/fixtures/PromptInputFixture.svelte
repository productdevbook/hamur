<script lang="ts">
  import {
    PromptInput,
    PromptInputInput,
    PromptInputSubmit,
  } from '../../../svelte/prompt-input'

  let { label, submitAction }: { label: string; submitAction: () => Promise<void> } = $props()
</script>

<PromptInput {submitAction}>
  <PromptInputInput aria-label={label} />
  <PromptInputSubmit />
</PromptInput>
