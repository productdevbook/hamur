<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import { EmojiPicker as EmojiPickerPrimitive } from '@hamur/ui-svelte/emoji-picker'
  import type { EmojiPickerErrorProps } from '@hamur/ui-svelte/emoji-picker'
  import { emojiPickerErrorClassName } from '../../styles/emoji-picker.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: EmojiPickerErrorProps & { class?: ClassValue; ref?: HTMLDivElement | null } = $props()
</script>

<EmojiPickerPrimitive.Error
  bind:ref
  data-slot="emoji-picker-error"
  class={cn(emojiPickerErrorClassName, className)}
  {...restProps}
/>
