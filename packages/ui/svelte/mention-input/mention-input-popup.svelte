<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    MentionInput as MentionInputPrimitive,
    type MentionInputPopupProps,
  } from '@hamur/ui-svelte/mention-input'
  import { mentionInputPopupClassName } from '../../styles/mention-input.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: MentionInputPopupProps & { class?: ClassValue } = $props()
</script>

<MentionInputPrimitive.Popup
  bind:ref
  data-slot="mention-input-popup"
  class={cn(mentionInputPopupClassName, className)}
  {...restProps}
/>
