<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    TokenField as TokenFieldPrimitive,
    type TokenFieldItemProps,
  } from '@hamur/ui-svelte/token-field'
  import { tokenFieldItemClassName } from '../../styles/token-field.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: TokenFieldItemProps & { class?: ClassValue } = $props()
</script>

<TokenFieldPrimitive.Item
  bind:ref
  data-slot="token-field-item"
  class={cn(tokenFieldItemClassName, className)}
  {...restProps}
/>
