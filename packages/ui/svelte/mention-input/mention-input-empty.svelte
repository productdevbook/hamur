<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    MentionInput as MentionInputPrimitive,
    type MentionInputEmptyProps,
  } from '@hamur/ui-svelte/mention-input'
  import { mentionInputEmptyClassName } from '../../styles/mention-input.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: MentionInputEmptyProps & { class?: ClassValue } = $props()
</script>

<MentionInputPrimitive.Empty
  bind:ref
  data-slot="mention-input-empty"
  class={cn(mentionInputEmptyClassName, className)}
  {...restProps}
/>
