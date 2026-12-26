<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import type { VariantProps } from 'class-variance-authority'
  import { Stories as StoriesPrimitive, type StoriesPreviousProps } from '@hamur/ui-svelte/stories'
  import { storiesPreviousClassName } from '../../styles/stories.ts'
  import { cn } from '../../styles/utils.ts'
  import { buttonVariants } from '../button'

  type ButtonVariants = VariantProps<typeof buttonVariants>

  let {
    ref = $bindable(null),
    class: className,
    variant = 'ghost',
    size = 'icon-sm',
    children,
    ...restProps
  }: StoriesPreviousProps & {
    class?: ClassValue
  } & ButtonVariants = $props()
</script>

<StoriesPrimitive.Previous
  bind:ref
  data-slot="stories-previous"
  class={cn(buttonVariants({ variant, size }), storiesPreviousClassName, className)}
  {...restProps}
>
  {#if children}
    {@render children()}
  {:else}
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" data-icon="previous">
      <path d="m15 18-6-6 6-6" />
    </svg>
  {/if}
</StoriesPrimitive.Previous>
