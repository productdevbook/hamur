<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import { EmojiPicker as EmojiPickerPrimitive } from '@hamur/ui-svelte/emoji-picker'
  import type { EmojiPickerSearchProps } from '@hamur/ui-svelte/emoji-picker'
  import { emojiPickerSearchClassName } from '../../styles/emoji-picker.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: EmojiPickerSearchProps & { class?: ClassValue; ref?: HTMLInputElement | null; } = $props()
</script>

<EmojiPickerPrimitive.Search
  bind:ref
  data-slot="emoji-picker-search"
  class={cn(emojiPickerSearchClassName, className)}
  {...restProps}
/>
