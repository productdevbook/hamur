<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    MentionInput as MentionInputPrimitive,
    type MentionInputGroupLabelProps,
  } from '@hamur/ui-svelte/mention-input'
  import { mentionInputGroupLabelClassName } from '../../styles/mention-input.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: MentionInputGroupLabelProps & { class?: ClassValue } = $props()
</script>

<MentionInputPrimitive.GroupLabel
  bind:ref
  data-slot="mention-input-group-label"
  class={cn(mentionInputGroupLabelClassName, className)}
  {...restProps}
/>
