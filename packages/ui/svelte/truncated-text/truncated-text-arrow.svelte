<script lang="ts">
  import { TruncatedText as TruncatedTextPrimitive } from '@hamur/ui-svelte/truncated-text'
  import type { TruncatedTextArrowProps } from '@hamur/ui-svelte/truncated-text'
  import { truncatedTextArrowClassName } from '../../styles/truncated-text.ts'
  import { cn } from '../../styles/utils.ts'
  import type { ClassValue } from 'svelte/elements'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps,
  }: TruncatedTextArrowProps & {
    class?: ClassValue
  } = $props()
</script>

<TruncatedTextPrimitive.Arrow
  bind:ref
  data-slot="truncated-text-arrow"
  class={cn(truncatedTextArrowClassName, className)}
  {...restProps}
/>
