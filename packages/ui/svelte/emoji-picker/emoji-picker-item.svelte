<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import { EmojiPicker as EmojiPickerPrimitive } from '@hamur/ui-svelte/emoji-picker'
  import type { EmojiPickerItemProps } from '@hamur/ui-svelte/emoji-picker'
  import { emojiPickerItemClassName } from '../../styles/emoji-picker.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: EmojiPickerItemProps & { class?: ClassValue; ref?: HTMLDivElement | null } = $props()
</script>

<EmojiPickerPrimitive.Item
  bind:ref
  data-slot="emoji-picker-item"
  class={cn(emojiPickerItemClassName, className)}
  {...restProps}
/>
