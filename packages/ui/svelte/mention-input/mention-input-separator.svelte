<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    MentionInput as MentionInputPrimitive,
    type MentionInputSeparatorProps,
  } from '@hamur/ui-svelte/mention-input'
  import { mentionInputSeparatorClassName } from '../../styles/mention-input.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: MentionInputSeparatorProps & { class?: ClassValue } = $props()
</script>

<MentionInputPrimitive.Separator
  bind:ref
  data-slot="mention-input-separator"
  class={cn(mentionInputSeparatorClassName, className)}
  {...restProps}
/>
