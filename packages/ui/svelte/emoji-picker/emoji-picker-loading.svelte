<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import { EmojiPicker as EmojiPickerPrimitive } from '@hamur/ui-svelte/emoji-picker'
  import type { EmojiPickerLoadingProps } from '@hamur/ui-svelte/emoji-picker'
  import { emojiPickerLoadingClassName } from '../../styles/emoji-picker.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: EmojiPickerLoadingProps & { class?: ClassValue; ref?: HTMLDivElement | null } = $props()
</script>

<EmojiPickerPrimitive.Loading
  bind:ref
  data-slot="emoji-picker-loading"
  class={cn(emojiPickerLoadingClassName, className)}
  {...restProps}
/>
