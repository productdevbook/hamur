<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    PasswordInput as PasswordInputPrimitive,
    type PasswordInputInputProps,
  } from '@hamur/ui-svelte/password-input'
  import { passwordInputInputClassName } from '../../styles/password-input.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: PasswordInputInputProps & {
    ref?: HTMLElementTagNameMap['input'] | null
    class?: ClassValue
  } = $props()
</script>

<PasswordInputPrimitive.Input
  bind:ref
  data-slot="password-input-input"
  class={cn(passwordInputInputClassName, className)}
  {...restProps}
/>
