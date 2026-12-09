<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    MentionInput as MentionInputPrimitive,
    type MentionInputItemProps,
  } from '@hamur/ui-svelte/mention-input'
  import { mentionInputItemClassName } from '../../styles/mention-input.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: MentionInputItemProps & { class?: ClassValue } = $props()
</script>

<MentionInputPrimitive.Item
  bind:ref
  data-slot="mention-input-item"
  class={cn(mentionInputItemClassName, className)}
  {...restProps}
/>
