<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    TokenField as TokenFieldPrimitive,
    type TokenFieldGroupProps,
  } from '@hamur/ui-svelte/token-field'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: TokenFieldGroupProps & { class?: ClassValue } = $props()
</script>

<TokenFieldPrimitive.Group
  bind:ref
  data-slot="token-field-group"
  class={cn(className)}
  {...restProps}
/>
