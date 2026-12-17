<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import { EmojiPicker as EmojiPickerPrimitive } from '@hamur/ui-svelte/emoji-picker'
  import type { EmojiPickerSkinToneItemProps } from '@hamur/ui-svelte/emoji-picker'
  import { emojiPickerSkinToneItemClassName } from '../../styles/emoji-picker.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: EmojiPickerSkinToneItemProps & { class?: ClassValue; ref?: HTMLButtonElement | null } = $props()
</script>

<EmojiPickerPrimitive.SkinToneItem
  bind:ref
  data-slot="emoji-picker-skin-tone-item"
  class={cn(emojiPickerSkinToneItemClassName, className)}
  {...restProps}
/>
