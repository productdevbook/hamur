<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    PromptInput as PromptInputPrimitive,
    type PromptInputInputProps,
  } from '@hamur/ui-svelte/prompt-input'
  import { promptInputInputClassName } from '../../styles/prompt-input.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: PromptInputInputProps & { class?: ClassValue } & { ref?: HTMLTextAreaElement | null } = $props()
</script>

<PromptInputPrimitive.Input
  bind:ref
  data-slot="prompt-input-input"
  class={cn(promptInputInputClassName, className)}
  {...restProps}
/>
