<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    Clipboard as ClipboardPrimitive,
    type ClipboardRootProps,
  } from '@hamur/ui-svelte/clipboard'
  import { clipboardClassName } from '../../styles/clipboard.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: ClipboardRootProps & { class?: ClassValue } = $props()
</script>

<ClipboardPrimitive.Root
  bind:ref
  data-slot="clipboard"
  class={cn(clipboardClassName, className)}
  {...restProps}
/>
