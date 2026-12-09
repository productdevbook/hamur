<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    Clipboard as ClipboardPrimitive,
    type ClipboardLabelProps,
  } from '@hamur/ui-svelte/clipboard'
  import { clipboardLabelClassName } from '../../styles/clipboard.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: ClipboardLabelProps & { class?: ClassValue } = $props()
</script>

<ClipboardPrimitive.Label
  bind:ref
  data-slot="clipboard-label"
  class={cn(clipboardLabelClassName, className)}
  {...restProps}
/>
