<script lang="ts">
  import { TruncatedText as TruncatedTextPrimitive } from '@hamur/ui-svelte/truncated-text'
  import type { TruncatedTextPopupProps } from '@hamur/ui-svelte/truncated-text'
  import { truncatedTextPopupClassName } from '../../styles/truncated-text.ts'
  import { cn } from '../../styles/utils.ts'
  import type { ClassValue } from 'svelte/elements'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps,
  }: TruncatedTextPopupProps & {
    class?: ClassValue
  } = $props()
</script>

<TruncatedTextPrimitive.Popup
  bind:ref
  data-slot="truncated-text-popup"
  class={cn(truncatedTextPopupClassName, className)}
  {...restProps}
/>
