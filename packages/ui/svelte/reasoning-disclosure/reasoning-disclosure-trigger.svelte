<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import type { VariantProps } from 'class-variance-authority'
  import {
    ReasoningDisclosure as ReasoningDisclosurePrimitive,
    type ReasoningDisclosureTriggerProps,
  } from '@hamur/ui-svelte/reasoning-disclosure'
  import { reasoningDisclosureTriggerClassName } from '../../styles/reasoning-disclosure.ts'
  import { cn } from '../../styles/utils.ts'
  import { buttonVariants } from '../button'

  type ButtonVariants = VariantProps<typeof buttonVariants>

  let {
    ref = $bindable(null),
    class: className,
    variant = 'ghost',
    size = 'default',
    ...restProps,
  }: ReasoningDisclosureTriggerProps & {
    ref?: HTMLElementTagNameMap['button'] | null
    class?: ClassValue
  } & ButtonVariants = $props()
</script>

<ReasoningDisclosurePrimitive.Trigger
  bind:ref
  data-slot="reasoning-disclosure-trigger"
  class={cn(buttonVariants({ variant, size }), reasoningDisclosureTriggerClassName, className)}
  {...restProps}
/>
