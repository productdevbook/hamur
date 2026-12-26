<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    TokenField as TokenFieldPrimitive,
    type TokenFieldListProps,
  } from '@hamur/ui-svelte/token-field'
  import { tokenFieldListClassName } from '../../styles/token-field.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: TokenFieldListProps & { class?: ClassValue } = $props()
</script>

<TokenFieldPrimitive.List
  bind:ref
  data-slot="token-field-list"
  class={cn(tokenFieldListClassName, className)}
  {...restProps}
/>
