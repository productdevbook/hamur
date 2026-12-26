<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    ReasoningDisclosure as ReasoningDisclosurePrimitive,
    type ReasoningDisclosureStatusProps,
  } from '@hamur/ui-svelte/reasoning-disclosure'
  import { reasoningDisclosureStatusClassName } from '../../styles/reasoning-disclosure.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps,
  }: ReasoningDisclosureStatusProps & {
    ref?: HTMLElementTagNameMap['div'] | null
    class?: ClassValue
  } = $props()
</script>

<ReasoningDisclosurePrimitive.Status
  bind:ref
  data-slot="reasoning-disclosure-status"
  class={cn(reasoningDisclosureStatusClassName, className)}
  {...restProps}
/>
