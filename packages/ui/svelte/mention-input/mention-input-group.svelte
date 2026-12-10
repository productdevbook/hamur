<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    MentionInput as MentionInputPrimitive,
    type MentionInputGroupProps,
  } from '@hamur/ui-svelte/mention-input'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: MentionInputGroupProps & { class?: ClassValue } = $props()
</script>

<MentionInputPrimitive.Group
  bind:ref
  data-slot="mention-input-group"
  class={cn(className)}
  {...restProps}
/>
