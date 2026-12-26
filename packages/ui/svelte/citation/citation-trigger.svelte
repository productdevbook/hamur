<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import type { VariantProps } from 'class-variance-authority'
  import { Citation as CitationPrimitive, type CitationTriggerProps } from '@hamur/ui-svelte/citation'
  import { citationTriggerClassName } from '../../styles/citation.ts'
  import { cn } from '../../styles/utils.ts'
  import { buttonVariants } from '../button'

  type ButtonVariants = VariantProps<typeof buttonVariants>

  let {
    ref = $bindable(null),
    class: className,
    variant = 'secondary',
    size = 'xs',
    ...restProps,
  }: CitationTriggerProps & {
    class?: ClassValue
  } & ButtonVariants = $props()
</script>

<CitationPrimitive.Trigger
  bind:ref
  data-slot="citation-trigger"
  class={cn(buttonVariants({ variant, size }), citationTriggerClassName, className)}
  {...restProps}
/>
