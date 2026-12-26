<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import type { VariantProps } from 'class-variance-authority'
  import { Stories as StoriesPrimitive, type StoriesNextProps } from '@hamur/ui-svelte/stories'
  import { storiesNextClassName } from '../../styles/stories.ts'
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
  }: StoriesNextProps & {
    class?: ClassValue
  } & ButtonVariants = $props()
</script>

<StoriesPrimitive.Next
  bind:ref
  data-slot="stories-next"
  class={cn(buttonVariants({ variant, size }), storiesNextClassName, className)}
  {...restProps}
>
  {#if children}
    {@render children()}
  {:else}
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" data-icon="next">
      <path d="m9 18 6-6-6-6" />
    </svg>
  {/if}
</StoriesPrimitive.Next>
