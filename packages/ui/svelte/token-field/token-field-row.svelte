<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    TokenField as TokenFieldPrimitive,
    type TokenFieldRowProps,
  } from '@hamur/ui-svelte/token-field'
  import { tokenFieldRowClassName } from '../../styles/token-field.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: TokenFieldRowProps & { class?: ClassValue } = $props()
</script>

<TokenFieldPrimitive.Row
  bind:ref
  data-slot="token-field-row"
  class={cn(tokenFieldRowClassName, className)}
  {...restProps}
/>
