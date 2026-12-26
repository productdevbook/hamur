<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    ReasoningDisclosure as ReasoningDisclosurePrimitive,
    type ReasoningDisclosurePanelProps,
  } from '@hamur/ui-svelte/reasoning-disclosure'
  import { reasoningDisclosurePanelClassName } from '../../styles/reasoning-disclosure.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps,
  }: ReasoningDisclosurePanelProps & {
    ref?: HTMLElementTagNameMap['div'] | null
    class?: ClassValue
  } = $props()
</script>

<ReasoningDisclosurePrimitive.Panel
  bind:ref
  data-slot="reasoning-disclosure-panel"
  class={cn(reasoningDisclosurePanelClassName, className)}
  {...restProps}
/>
