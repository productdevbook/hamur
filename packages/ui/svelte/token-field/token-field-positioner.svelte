<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    TokenField as TokenFieldPrimitive,
    type TokenFieldPositionerProps,
  } from '@hamur/ui-svelte/token-field'
  import { tokenFieldPositionerClassName } from '../../styles/token-field.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    sideOffset = 4,
    ...restProps
  }: TokenFieldPositionerProps & { class?: ClassValue } = $props()
</script>

<TokenFieldPrimitive.Positioner
  bind:ref
  data-slot="token-field-positioner"
  {sideOffset}
  class={cn(tokenFieldPositionerClassName, className)}
  {...restProps}
/>
