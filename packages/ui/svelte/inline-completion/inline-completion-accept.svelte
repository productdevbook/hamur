<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import type { VariantProps } from 'class-variance-authority'
  import {
    InlineCompletion as InlineCompletionPrimitive,
    type InlineCompletionAcceptProps,
  } from '@hamur/ui-svelte/inline-completion'
  import { inlineCompletionAcceptClassName } from '../../styles/inline-completion.ts'
  import { cn } from '../../styles/utils.ts'
  import { buttonVariants } from '../button'

  type ButtonVariants = VariantProps<typeof buttonVariants>

  let {
    ref = $bindable(null),
    class: className,
    variant = 'outline',
    size = 'sm',
    ...restProps,
  }: InlineCompletionAcceptProps & {
    ref?: HTMLElementTagNameMap['button'] | null
    class?: ClassValue
  } & ButtonVariants = $props()
</script>

<InlineCompletionPrimitive.Accept
  bind:ref
  data-slot="inline-completion-accept"
  class={cn(buttonVariants({ variant, size }), inlineCompletionAcceptClassName, className)}
  {...restProps}
/>
