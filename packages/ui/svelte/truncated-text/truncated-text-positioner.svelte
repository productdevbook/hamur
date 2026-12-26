<script lang="ts">
  import { TruncatedText as TruncatedTextPrimitive } from '@hamur/ui-svelte/truncated-text'
  import type { TruncatedTextPositionerProps } from '@hamur/ui-svelte/truncated-text'
  import { truncatedTextPositionerClassName } from '../../styles/truncated-text.ts'
  import { cn } from '../../styles/utils.ts'
  import type { ClassValue } from 'svelte/elements'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps,
  }: TruncatedTextPositionerProps & {
    class?: ClassValue
  } = $props()
</script>

<TruncatedTextPrimitive.Positioner
  bind:ref
  data-slot="truncated-text-positioner"
  class={cn(truncatedTextPositionerClassName, className)}
  {...restProps}
/>
