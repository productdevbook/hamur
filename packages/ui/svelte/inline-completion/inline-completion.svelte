<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    InlineCompletion as InlineCompletionPrimitive,
    type InlineCompletionRootProps,
  } from '@hamur/ui-svelte/inline-completion'
  import { inlineCompletionClassName } from '../../styles/inline-completion.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps,
  }: InlineCompletionRootProps & {
    class?: ClassValue
  } = $props()
</script>

<InlineCompletionPrimitive.Root
  bind:ref
  data-slot="inline-completion"
  class={cn(inlineCompletionClassName, className)}
  {...restProps}
/>
