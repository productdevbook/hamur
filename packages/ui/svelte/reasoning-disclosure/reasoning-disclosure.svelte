<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    ReasoningDisclosure as ReasoningDisclosurePrimitive,
    type ReasoningDisclosureRootProps,
  } from '@hamur/ui-svelte/reasoning-disclosure'
  import { reasoningDisclosureClassName } from '../../styles/reasoning-disclosure.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps,
  }: ReasoningDisclosureRootProps & {
    ref?: HTMLElementTagNameMap['div'] | null
    class?: ClassValue
  } = $props()
</script>

<ReasoningDisclosurePrimitive.Root
  bind:ref
  data-slot="reasoning-disclosure"
  class={cn(reasoningDisclosureClassName, className)}
  {...restProps}
/>
