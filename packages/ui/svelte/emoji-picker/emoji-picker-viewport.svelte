<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import { EmojiPicker as EmojiPickerPrimitive } from '@hamur/ui-svelte/emoji-picker'
  import type { EmojiPickerViewportProps } from '@hamur/ui-svelte/emoji-picker'
  import { emojiPickerViewportClassName } from '../../styles/emoji-picker.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: EmojiPickerViewportProps & { class?: ClassValue; ref?: HTMLDivElement | null } = $props()
</script>

<EmojiPickerPrimitive.Viewport
  bind:ref
  data-slot="emoji-picker-viewport"
  class={cn(emojiPickerViewportClassName, className)}
  {...restProps}
/>
