<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    MentionInput as MentionInputPrimitive,
    type MentionInputRowProps,
  } from '@hamur/ui-svelte/mention-input'
  import { mentionInputRowClassName } from '../../styles/mention-input.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: MentionInputRowProps & { class?: ClassValue } = $props()
</script>

<MentionInputPrimitive.Row
  bind:ref
  data-slot="mention-input-row"
  class={cn(mentionInputRowClassName, className)}
  {...restProps}
/>
