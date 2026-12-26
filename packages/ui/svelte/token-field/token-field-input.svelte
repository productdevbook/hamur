<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    TokenField as TokenFieldPrimitive,
    type TokenFieldInputProps,
  } from '@hamur/ui-svelte/token-field'
  import { tokenFieldInputClassName } from '../../styles/token-field.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: TokenFieldInputProps & { class?: ClassValue; ref?: HTMLElement | null } = $props()
</script>

<TokenFieldPrimitive.Input
  bind:ref
  data-slot="token-field-input"
  class={cn(tokenFieldInputClassName, className)}
  {...restProps}
/>
