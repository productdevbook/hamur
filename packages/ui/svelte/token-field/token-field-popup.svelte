<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    TokenField as TokenFieldPrimitive,
    type TokenFieldPopupProps,
  } from '@hamur/ui-svelte/token-field'
  import { tokenFieldPopupClassName } from '../../styles/token-field.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: TokenFieldPopupProps & { class?: ClassValue } = $props()
</script>

<TokenFieldPrimitive.Popup
  bind:ref
  data-slot="token-field-popup"
  class={cn(tokenFieldPopupClassName, className)}
  {...restProps}
/>
