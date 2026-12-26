<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    InlineCompletion as InlineCompletionPrimitive,
    type InlineCompletionInputProps,
  } from '@hamur/ui-svelte/inline-completion'
  import { inlineCompletionInputClassName } from '../../styles/inline-completion.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps,
  }: InlineCompletionInputProps & {
    ref?: HTMLElementTagNameMap['textarea'] | null
    class?: ClassValue
  } = $props()
</script>

<InlineCompletionPrimitive.Input
  bind:ref
  data-slot="inline-completion-input"
  class={cn(inlineCompletionInputClassName, className)}
  {...restProps}
/>
