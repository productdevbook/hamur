<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import type { VariantProps } from 'class-variance-authority'
  import { Citation as CitationPrimitive, type CitationPreviousProps } from '@hamur/ui-svelte/citation'
  import { citationPreviousClassName } from '../../styles/citation.ts'
  import { cn } from '../../styles/utils.ts'
  import { buttonVariants } from '../button'

  type ButtonVariants = VariantProps<typeof buttonVariants>

  let {
    ref = $bindable(null),
    class: className,
    variant = 'outline',
    size = 'sm',
    ...restProps,
  }: CitationPreviousProps & {
    class?: ClassValue
  } & ButtonVariants = $props()
</script>

<CitationPrimitive.Previous
  bind:ref
  data-slot="citation-previous"
  class={cn(buttonVariants({ variant, size }), citationPreviousClassName, className)}
  {...restProps}
/>
