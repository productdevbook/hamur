<script lang="ts">
  import type { VariantProps } from 'class-variance-authority'
  import type { ClassValue } from 'svelte/elements'
  import {
    Autocomplete as AutocompletePrimitive,
    type AutocompleteTriggerProps,
  } from '@hamur/ui-svelte/autocomplete'
  import { autocompleteTriggerClassName, autocompleteTriggerLabelClassName } from '../../styles/autocomplete.ts'
  import { cn } from '../../styles/utils.ts'
  import { buttonVariants } from '../button'

  let {
    ref = $bindable(null),
    class: className,
    variant = 'ghost',
    size = 'icon-xs',
    children,
    ...restProps
  }: AutocompleteTriggerProps & {
    class?: ClassValue
    variant?: VariantProps<typeof buttonVariants>['variant']
    size?: VariantProps<typeof buttonVariants>['size']
  } = $props()
</script>

<AutocompletePrimitive.Trigger
  bind:ref
  data-slot="autocomplete-trigger"
  class={cn(buttonVariants({ variant, size }), autocompleteTriggerClassName, className)}
  {...restProps}
>
  {#if children}
    {@render children()}
  {:else}
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6" /></svg><span class={autocompleteTriggerLabelClassName}>Show suggestions</span>
  {/if}
</AutocompletePrimitive.Trigger>
