<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    MentionInput as MentionInputPrimitive,
    type MentionInputPositionerProps,
  } from '@hamur/ui-svelte/mention-input'
  import { mentionInputPositionerClassName } from '../../styles/mention-input.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    sideOffset = 4,
    ...restProps
  }: MentionInputPositionerProps & { class?: ClassValue } = $props()
</script>

<MentionInputPrimitive.Positioner
  bind:ref
  data-slot="mention-input-positioner"
  {sideOffset}
  class={cn(mentionInputPositionerClassName, className)}
  {...restProps}
/>
