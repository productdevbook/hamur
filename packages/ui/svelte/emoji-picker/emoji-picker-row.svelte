<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import { EmojiPicker as EmojiPickerPrimitive } from '@hamur/ui-svelte/emoji-picker'
  import type { EmojiPickerRowProps } from '@hamur/ui-svelte/emoji-picker'
  import { emojiPickerRowClassName } from '../../styles/emoji-picker.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: EmojiPickerRowProps & { class?: ClassValue; ref?: HTMLDivElement | null } = $props()
</script>

<EmojiPickerPrimitive.Row
  bind:ref
  data-slot="emoji-picker-row"
  class={cn(emojiPickerRowClassName, className)}
  {...restProps}
/>
