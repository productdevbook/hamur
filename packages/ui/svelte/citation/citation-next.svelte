<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import type { VariantProps } from 'class-variance-authority'
  import { Citation as CitationPrimitive, type CitationNextProps } from '@hamur/ui-svelte/citation'
  import { citationNextClassName } from '../../styles/citation.ts'
  import { cn } from '../../styles/utils.ts'
  import { buttonVariants } from '../button'

  type ButtonVariants = VariantProps<typeof buttonVariants>

  let {
    ref = $bindable(null),
    class: className,
    variant = 'outline',
    size = 'sm',
    ...restProps,
  }: CitationNextProps & {
    class?: ClassValue
  } & ButtonVariants = $props()
</script>

<CitationPrimitive.Next
  bind:ref
  data-slot="citation-next"
  class={cn(buttonVariants({ variant, size }), citationNextClassName, className)}
  {...restProps}
/>
