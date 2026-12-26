<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    TokenField as TokenFieldPrimitive,
    type TokenFieldArrowProps,
  } from '@hamur/ui-svelte/token-field'
  import { tokenFieldArrowClassName } from '../../styles/token-field.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: TokenFieldArrowProps & { class?: ClassValue } = $props()
</script>

<TokenFieldPrimitive.Arrow
  bind:ref
  data-slot="token-field-arrow"
  class={cn(tokenFieldArrowClassName, className)}
  {...restProps}
/>
