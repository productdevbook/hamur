<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import { EmojiPicker as EmojiPickerPrimitive } from '@hamur/ui-svelte/emoji-picker'
  import type { EmojiPickerGroupLabelProps } from '@hamur/ui-svelte/emoji-picker'
  import { emojiPickerGroupLabelClassName } from '../../styles/emoji-picker.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: EmojiPickerGroupLabelProps & { class?: ClassValue; ref?: HTMLDivElement | null } = $props()
</script>

<EmojiPickerPrimitive.GroupLabel
  bind:ref
  data-slot="emoji-picker-group-label"
  class={cn(emojiPickerGroupLabelClassName, className)}
  {...restProps}
/>
