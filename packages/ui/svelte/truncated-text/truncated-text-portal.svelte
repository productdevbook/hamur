<script lang="ts">
  import { TruncatedText as TruncatedTextPrimitive } from '@hamur/ui-svelte/truncated-text'
  import type { TruncatedTextPortalProps } from '@hamur/ui-svelte/truncated-text'
  import { truncatedTextPortalClassName } from '../../styles/truncated-text.ts'
  import { cn } from '../../styles/utils.ts'
  import type { ClassValue } from 'svelte/elements'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps,
  }: TruncatedTextPortalProps & {
    class?: ClassValue
  } = $props()
</script>

<TruncatedTextPrimitive.Portal
  bind:ref
  data-slot="truncated-text-portal"
  class={cn(truncatedTextPortalClassName, className)}
  {...restProps}
/>
