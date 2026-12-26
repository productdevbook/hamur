<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    TokenField as TokenFieldPrimitive,
    type TokenFieldGroupLabelProps,
  } from '@hamur/ui-svelte/token-field'
  import { tokenFieldGroupLabelClassName } from '../../styles/token-field.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: TokenFieldGroupLabelProps & { class?: ClassValue } = $props()
</script>

<TokenFieldPrimitive.GroupLabel
  bind:ref
  data-slot="token-field-group-label"
  class={cn(tokenFieldGroupLabelClassName, className)}
  {...restProps}
/>
