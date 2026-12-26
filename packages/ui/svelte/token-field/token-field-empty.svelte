<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    TokenField as TokenFieldPrimitive,
    type TokenFieldEmptyProps,
  } from '@hamur/ui-svelte/token-field'
  import { tokenFieldEmptyClassName } from '../../styles/token-field.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: TokenFieldEmptyProps & { class?: ClassValue } = $props()
</script>

<TokenFieldPrimitive.Empty
  bind:ref
  data-slot="token-field-empty"
  class={cn(tokenFieldEmptyClassName, className)}
  {...restProps}
/>
