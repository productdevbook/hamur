<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    PromptInput as PromptInputPrimitive,
    type PromptInputRootProps,
  } from '@hamur/ui-svelte/prompt-input'
  import { promptInputClassName } from '../../styles/prompt-input.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: PromptInputRootProps & { class?: ClassValue } = $props()
</script>

<PromptInputPrimitive.Root
  bind:ref
  data-slot="prompt-input"
  class={cn(promptInputClassName, className)}
  {...restProps}
/>
