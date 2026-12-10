<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    Clipboard as ClipboardPrimitive,
    type ClipboardValueProps,
  } from '@hamur/ui-svelte/clipboard'
  import { clipboardValueClassName } from '../../styles/clipboard.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: ClipboardValueProps & { class?: ClassValue } = $props()
</script>

<ClipboardPrimitive.Value
  bind:ref
  data-slot="clipboard-value"
  class={cn(clipboardValueClassName, className)}
  {...restProps}
/>
