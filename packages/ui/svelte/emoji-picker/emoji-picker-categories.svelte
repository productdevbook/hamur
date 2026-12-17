<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import { EmojiPicker as EmojiPickerPrimitive } from '@hamur/ui-svelte/emoji-picker'
  import type { EmojiPickerCategoriesProps } from '@hamur/ui-svelte/emoji-picker'
  import { emojiPickerCategoriesClassName } from '../../styles/emoji-picker.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: EmojiPickerCategoriesProps & { class?: ClassValue; ref?: HTMLDivElement | null } = $props()
</script>

<EmojiPickerPrimitive.Categories
  bind:ref
  data-slot="emoji-picker-categories"
  class={cn(emojiPickerCategoriesClassName, className)}
  {...restProps}
/>
