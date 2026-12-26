<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    ReasoningDisclosure as ReasoningDisclosurePrimitive,
    type ReasoningDisclosureViewportProps,
  } from '@hamur/ui-svelte/reasoning-disclosure'
  import { reasoningDisclosureViewportClassName } from '../../styles/reasoning-disclosure.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps,
  }: ReasoningDisclosureViewportProps & {
    ref?: HTMLElementTagNameMap['div'] | null
    class?: ClassValue
  } = $props()
</script>

<ReasoningDisclosurePrimitive.Viewport
  bind:ref
  data-slot="reasoning-disclosure-viewport"
  class={cn(reasoningDisclosureViewportClassName, className)}
  {...restProps}
/>
