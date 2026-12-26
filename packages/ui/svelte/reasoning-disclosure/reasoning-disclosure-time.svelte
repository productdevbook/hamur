<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    ReasoningDisclosure as ReasoningDisclosurePrimitive,
    type ReasoningDisclosureTimeProps,
  } from '@hamur/ui-svelte/reasoning-disclosure'
  import { reasoningDisclosureTimeClassName } from '../../styles/reasoning-disclosure.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps,
  }: ReasoningDisclosureTimeProps & {
    ref?: HTMLElementTagNameMap['span'] | null
    class?: ClassValue
  } = $props()
</script>

<ReasoningDisclosurePrimitive.Time
  bind:ref
  data-slot="reasoning-disclosure-time"
  class={cn(reasoningDisclosureTimeClassName, className)}
  {...restProps}
/>
