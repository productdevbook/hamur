<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    MentionInput as MentionInputPrimitive,
    type MentionInputInputProps,
  } from '@hamur/ui-svelte/mention-input'
  import { mentionInputInputClassName } from '../../styles/mention-input.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: MentionInputInputProps & { class?: ClassValue; ref?: HTMLTextAreaElement | null } = $props()
</script>

<MentionInputPrimitive.Input
  bind:ref
  data-slot="mention-input-input"
  class={cn(mentionInputInputClassName, className)}
  {...restProps}
/>
