<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    Clipboard as ClipboardPrimitive,
    type ClipboardInputProps,
  } from '@hamur/ui-svelte/clipboard'
  import { clipboardInputClassName } from '../../styles/clipboard.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: ClipboardInputProps & { class?: ClassValue } = $props()
</script>

<ClipboardPrimitive.Input
  bind:ref
  data-slot="clipboard-input"
  class={cn(clipboardInputClassName, className)}
  {...restProps}
/>
