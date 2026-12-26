<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    TokenField as TokenFieldPrimitive,
    type TokenFieldSeparatorProps,
  } from '@hamur/ui-svelte/token-field'
  import { tokenFieldSeparatorClassName } from '../../styles/token-field.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: TokenFieldSeparatorProps & { class?: ClassValue } = $props()
</script>

<TokenFieldPrimitive.Separator
  bind:ref
  data-slot="token-field-separator"
  class={cn(tokenFieldSeparatorClassName, className)}
  {...restProps}
/>
