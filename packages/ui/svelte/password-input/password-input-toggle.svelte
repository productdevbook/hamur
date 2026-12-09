<script lang="ts">
  import type { VariantProps } from 'class-variance-authority'
  import type { ClassValue } from 'svelte/elements'
  import {
    PasswordInput as PasswordInputPrimitive,
    type PasswordInputToggleProps,
  } from '@hamur/ui-svelte/password-input'
  import { passwordInputToggleClassName } from '../../styles/password-input.ts'
  import { cn } from '../../styles/utils.ts'
  import { buttonVariants } from '../button'
  import PasswordInputIndicator from './password-input-indicator.svelte'

  let {
    ref = $bindable(null),
    class: className,
    variant = 'ghost',
    size = 'icon-xs',
    children,
    ...restProps
  }: PasswordInputToggleProps & {
    class?: ClassValue
    variant?: VariantProps<typeof buttonVariants>['variant']
    size?: VariantProps<typeof buttonVariants>['size']
  } = $props()
</script>

<PasswordInputPrimitive.Toggle
  bind:ref
  data-slot="password-input-toggle"
  class={cn(buttonVariants({ variant, size }), passwordInputToggleClassName, className)}
  {...restProps}
>
  {#if children}
    {@render children()}
  {:else}
    <PasswordInputIndicator />
  {/if}
</PasswordInputPrimitive.Toggle>
