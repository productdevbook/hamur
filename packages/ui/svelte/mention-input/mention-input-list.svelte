<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    MentionInput as MentionInputPrimitive,
    type MentionInputListProps,
  } from '@hamur/ui-svelte/mention-input'
  import { mentionInputListClassName } from '../../styles/mention-input.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: MentionInputListProps & { class?: ClassValue } = $props()
</script>

<MentionInputPrimitive.List
  bind:ref
  data-slot="mention-input-list"
  class={cn(mentionInputListClassName, className)}
  {...restProps}
/>
