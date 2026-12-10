<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    MentionInput as MentionInputPrimitive,
    type MentionInputArrowProps,
  } from '@hamur/ui-svelte/mention-input'
  import { mentionInputArrowClassName } from '../../styles/mention-input.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: MentionInputArrowProps & { class?: ClassValue } = $props()
</script>

<MentionInputPrimitive.Arrow
  bind:ref
  data-slot="mention-input-arrow"
  class={cn(mentionInputArrowClassName, className)}
  {...restProps}
/>
