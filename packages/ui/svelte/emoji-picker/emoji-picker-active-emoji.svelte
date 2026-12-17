<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import { EmojiPicker as EmojiPickerPrimitive } from '@hamur/ui-svelte/emoji-picker'
  import type { EmojiPickerActiveEmojiProps } from '@hamur/ui-svelte/emoji-picker'
  import { emojiPickerActiveEmojiClassName } from '../../styles/emoji-picker.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: EmojiPickerActiveEmojiProps & { class?: ClassValue; ref?: HTMLDivElement | null } = $props()
</script>

<EmojiPickerPrimitive.ActiveEmoji
  bind:ref
  data-slot="emoji-picker-active-emoji"
  class={cn(emojiPickerActiveEmojiClassName, className)}
  {...restProps}
/>
