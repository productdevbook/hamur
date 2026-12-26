<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    InlineCompletion as InlineCompletionPrimitive,
    type InlineCompletionGhostProps,
  } from '@hamur/ui-svelte/inline-completion'
  import { inlineCompletionGhostClassName } from '../../styles/inline-completion.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps,
  }: InlineCompletionGhostProps & {
    ref?: HTMLDivElement | null
    class?: ClassValue
  } = $props()
</script>

<InlineCompletionPrimitive.Ghost
  bind:ref
  data-slot="inline-completion-ghost"
  class={cn(inlineCompletionGhostClassName, className)}
  {...restProps}
/>
