<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import type { VariantProps } from 'class-variance-authority'
  import { Citation as CitationPrimitive, type CitationCloseProps } from '@hamur/ui-svelte/citation'
  import { citationCloseClassName } from '../../styles/citation.ts'
  import { cn } from '../../styles/utils.ts'
  import { buttonVariants } from '../button'

  type ButtonVariants = VariantProps<typeof buttonVariants>

  let {
    ref = $bindable(null),
    class: className,
    variant = 'ghost',
    size = 'sm',
    ...restProps,
  }: CitationCloseProps & {
    class?: ClassValue
  } & ButtonVariants = $props()
</script>

<CitationPrimitive.Close
  bind:ref
  data-slot="citation-close"
  class={cn(buttonVariants({ variant, size }), citationCloseClassName, className)}
  {...restProps}
/>
