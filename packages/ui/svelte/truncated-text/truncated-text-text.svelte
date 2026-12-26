<script lang="ts">
  import { TruncatedText as TruncatedTextPrimitive } from '@hamur/ui-svelte/truncated-text'
  import type { TruncatedTextTextProps } from '@hamur/ui-svelte/truncated-text'
  import { truncatedTextTextClassName } from '../../styles/truncated-text.ts'
  import { cn } from '../../styles/utils.ts'
  import type { ClassValue } from 'svelte/elements'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps,
  }: TruncatedTextTextProps & {
    class?: ClassValue
  } = $props()
</script>

<TruncatedTextPrimitive.Text
  bind:ref
  data-slot="truncated-text-text"
  class={cn(truncatedTextTextClassName, className)}
  {...restProps}
/>
