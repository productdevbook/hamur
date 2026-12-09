<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    PasswordInput as PasswordInputPrimitive,
    type PasswordInputRootProps,
  } from '@hamur/ui-svelte/password-input'
  import { passwordInputClassName } from '../../styles/password-input.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: PasswordInputRootProps & {
    class?: ClassValue
  } = $props()
</script>

<PasswordInputPrimitive.Root
  bind:ref
  data-slot="password-input"
  class={cn(passwordInputClassName, className)}
  {...restProps}
/>
