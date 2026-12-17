<script lang="ts">
  import type { VariantProps } from 'class-variance-authority'
  import type { ClassValue } from 'svelte/elements'
  import {
    Autocomplete as AutocompletePrimitive,
    type AutocompleteClearProps,
  } from '@hamur/ui-svelte/autocomplete'
  import { autocompleteClearClassName, autocompleteClearLabelClassName } from '../../styles/autocomplete.ts'
  import { cn } from '../../styles/utils.ts'
  import { buttonVariants } from '../button'

  let {
    ref = $bindable(null),
    class: className,
    variant = 'ghost',
    size = 'icon-xs',
    children,
    ...restProps
  }: AutocompleteClearProps & {
    class?: ClassValue
    variant?: VariantProps<typeof buttonVariants>['variant']
    size?: VariantProps<typeof buttonVariants>['size']
  } = $props()
</script>

<AutocompletePrimitive.Clear
  bind:ref
  data-slot="autocomplete-clear"
  class={cn(buttonVariants({ variant, size }), autocompleteClearClassName, className)}
  {...restProps}
>
  {#if children}
    {@render children()}
  {:else}
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 6 6 18" /><path d="m6 6 12 12" /></svg><span class={autocompleteClearLabelClassName}>Clear</span>
  {/if}
</AutocompletePrimitive.Clear>
